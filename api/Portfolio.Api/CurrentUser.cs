using Portfolio.Application;
namespace Portfolio.Api;

/// <summary>Reads the user id that Program.cs puts on the principal after validating the JWT against the database.</summary>
public class CurrentUser(IHttpContextAccessor http) : ICurrentUser
{
    public int Id => int.TryParse(http.HttpContext?.User.FindFirst("uid")?.Value, out var id) ? id : throw new ServiceException(401, "Not signed in.");
}

/// <summary>Turns ServiceException into { "error": "..." } with the right status code.</summary>
public class ServiceExceptionFilter : Microsoft.AspNetCore.Mvc.Filters.IExceptionFilter
{
    public void OnException(Microsoft.AspNetCore.Mvc.Filters.ExceptionContext c)
    {
        if (c.Exception is not ServiceException s) return;
        c.Result = new Microsoft.AspNetCore.Mvc.ObjectResult(new { error = s.Message, code = s.Code }) { StatusCode = s.Status };
        c.ExceptionHandled = true;
    }
}
