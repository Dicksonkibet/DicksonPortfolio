using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Portfolio.Api;
using Portfolio.Application;
using Portfolio.Infrastructure;
var b = WebApplication.CreateBuilder(args);
var jwt = b.Configuration.GetSection("Jwt").Get<JwtOptions>() ?? new();
if (jwt.Key.Length < 32) throw new InvalidOperationException("Jwt:Key must be set (32+ chars) via env var Jwt__Key or user-secrets.");
// Required-ness is checked by each entity's Validate(); the implicit [Required] on non-nullable strings would reject blank optional fields like "GitHub".
b.Services.AddControllers(o => { o.Filters.Add<ServiceExceptionFilter>(); o.SuppressImplicitRequiredAttributeForNonNullableReferenceTypes = true; });
b.Services.AddProblemDetails();
b.Services.AddHttpContextAccessor().AddScoped<ICurrentUser, CurrentUser>();
b.Services.AddApplication().AddInfrastructure(b.Configuration);
b.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.MapInboundClaims = false;
    o.TokenValidationParameters = new()
    { ValidIssuer = jwt.Issuer, ValidAudience = jwt.Audience, IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)), ValidateIssuerSigningKey = true, ClockSkew = TimeSpan.FromMinutes(1) };
    // After the signature checks out, load the user: suspended/deleted accounts are rejected immediately,
    // and the role always comes from the database rather than from the token.
    o.Events = new JwtBearerEvents
    {
        OnTokenValidated = async ctx =>
        {
            var sub = ctx.Principal?.FindFirst("sub")?.Value ?? ctx.Principal?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (!int.TryParse(sub, out var id) || ctx.Principal?.Identity is not ClaimsIdentity identity) { ctx.Fail("Invalid token."); return; }
            var db = ctx.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
            var u = await db.Users.AsNoTracking().Where(x => x.Id == id).Select(x => new { x.IsActive, x.Role }).FirstOrDefaultAsync(ctx.HttpContext.RequestAborted);
            if (u is null || !u.IsActive) { ctx.Fail("Account unavailable."); return; }
            identity.AddClaims(new[] { new Claim("uid", id.ToString()), new Claim(ClaimTypes.Role, u.Role) });
        }
    };
});
b.Services.AddAuthorization();
b.Services.Configure<ForwardedHeadersOptions>(o => { o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto; o.KnownNetworks.Clear(); o.KnownProxies.Clear(); });
// 10 requests/minute per client IP for login, register and the contact form (one shared bucket would lock everybody out together).
b.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = 429;
    o.AddPolicy("public", ctx => RateLimitPartition.GetFixedWindowLimiter(ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
});
b.Services.AddEndpointsApiExplorer();
b.Services.AddSwaggerGen(c => { c.AddSecurityDefinition("Bearer", new() { Type = SecuritySchemeType.Http, Scheme = "bearer", BearerFormat = "JWT" });
    c.AddSecurityRequirement(new() { { new OpenApiSecurityScheme { Reference = new() { Type = ReferenceType.SecurityScheme, Id = "Bearer" } }, [] } }); });
var origins = b.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? ["http://localhost:4200"];
b.Services.AddCors(o => o.AddDefaultPolicy(p => p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod()));
var app = b.Build();
await app.Services.InitialiseDatabaseAsync();
app.UseForwardedHeaders();
app.UseExceptionHandler();
if (app.Environment.IsDevelopment() || app.Configuration.GetValue<bool>("Swagger")) { app.UseSwagger(); app.UseSwaggerUI(); }
// Photos stored with the "local" provider are served from /uploads (see Storage__LocalPath).
var uploads = app.Services.GetRequiredService<LocalFiles>().Root;
Directory.CreateDirectory(uploads);
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(uploads), RequestPath = "/uploads",
    OnPrepareResponse = c => { c.Context.Response.Headers.CacheControl = "public,max-age=31536000,immutable"; c.Context.Response.Headers["X-Content-Type-Options"] = "nosniff"; }
});
app.UseCors(); app.UseRateLimiter(); app.UseAuthentication(); app.UseAuthorization();
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapControllers(); app.Run();
