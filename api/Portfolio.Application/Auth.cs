using Portfolio.Domain;
namespace Portfolio.Application;
public record LoginRequest(string Email, string Password);
public record LoginResponse(string Token, DateTime ExpiresAt);
public interface IPasswordHasher { string Hash(string password); bool Verify(string password, string hash); }
public interface ITokenService { LoginResponse Create(AdminUser user); }
public interface IAuthService { Task<LoginResponse?> LoginAsync(LoginRequest r, CancellationToken ct); }
public class AuthService(IRepository<AdminUser> users, IPasswordHasher hasher, ITokenService tokens) : IAuthService
{
    public async Task<LoginResponse?> LoginAsync(LoginRequest r, CancellationToken ct)
    {
        var u = (await users.ListAsync(ct)).FirstOrDefault(x => x.Email.Equals(r.Email, StringComparison.OrdinalIgnoreCase));
        return u is not null && hasher.Verify(r.Password, u.PasswordHash) ? tokens.Create(u) : null;
    }
}
public interface ICrudService<T> where T : BaseEntity
{ Task<IReadOnlyList<T>> ListAsync(CancellationToken ct); Task<T?> GetAsync(int id, CancellationToken ct); Task<T> CreateAsync(T e, CancellationToken ct); Task<bool> UpdateAsync(int id, T e, CancellationToken ct); Task<bool> DeleteAsync(int id, CancellationToken ct); }
public class CrudService<T>(IRepository<T> repo) : ICrudService<T> where T : BaseEntity
{
    public Task<IReadOnlyList<T>> ListAsync(CancellationToken ct) => repo.ListAsync(ct);
    public Task<T?> GetAsync(int id, CancellationToken ct) => repo.GetByIdAsync(id, ct);
    public async Task<T> CreateAsync(T e, CancellationToken ct) { e.Id = 0; e.CreatedAt = DateTime.UtcNow; await repo.AddAsync(e, ct); return e; }
    public async Task<bool> UpdateAsync(int id, T e, CancellationToken ct)
    { var old = await repo.GetByIdAsync(id, ct); if (old is null) return false; e.Id = id; e.CreatedAt = old.CreatedAt; await repo.UpdateAsync(e, ct); return true; }
    public async Task<bool> DeleteAsync(int id, CancellationToken ct)
    { var old = await repo.GetByIdAsync(id, ct); if (old is null) return false; await repo.DeleteAsync(old, ct); return true; }
}
