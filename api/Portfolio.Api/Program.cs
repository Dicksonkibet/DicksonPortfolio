using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Portfolio.Application;
using Portfolio.Infrastructure;
var b = WebApplication.CreateBuilder(args);
var jwt = b.Configuration.GetSection("Jwt").Get<JwtOptions>() ?? new();
if (jwt.Key.Length < 32) throw new InvalidOperationException("Jwt:Key must be set (32+ chars) via env var Jwt__Key or user-secrets.");
b.Services.AddControllers();
b.Services.AddProblemDetails();
b.Services.AddApplication().AddInfrastructure(b.Configuration);
b.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o => o.TokenValidationParameters = new()
{ ValidIssuer = jwt.Issuer, ValidAudience = jwt.Audience, IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)), ValidateIssuerSigningKey = true, ClockSkew = TimeSpan.FromMinutes(1) });
b.Services.AddAuthorization();
b.Services.AddRateLimiter(o => { o.RejectionStatusCode = 429; o.AddFixedWindowLimiter("public", x => { x.PermitLimit = 10; x.Window = TimeSpan.FromMinutes(1); }); });
b.Services.AddEndpointsApiExplorer();
b.Services.AddSwaggerGen(c => { c.AddSecurityDefinition("Bearer", new() { Type = SecuritySchemeType.Http, Scheme = "bearer", BearerFormat = "JWT" });
    c.AddSecurityRequirement(new() { { new OpenApiSecurityScheme { Reference = new() { Type = ReferenceType.SecurityScheme, Id = "Bearer" } }, [] } }); });
var origins = b.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? ["http://localhost:4200"];
b.Services.AddCors(o => o.AddDefaultPolicy(p => p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod()));
var app = b.Build();
await app.Services.InitialiseDatabaseAsync();
app.UseExceptionHandler();
if (app.Environment.IsDevelopment() || app.Configuration.GetValue<bool>("Swagger")) { app.UseSwagger(); app.UseSwaggerUI(); }
app.UseCors(); app.UseRateLimiter(); app.UseAuthentication(); app.UseAuthorization();
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapControllers(); app.Run();
