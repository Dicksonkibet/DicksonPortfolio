using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Portfolio.Application;
using Portfolio.Domain;
namespace Portfolio.Infrastructure;
public class JwtOptions { public string Key { get; set; } = ""; public string Issuer { get; set; } = "portfolio"; public string Audience { get; set; } = "portfolio-users"; public int Minutes { get; set; } = 60; }
public class PasswordHasher : IPasswordHasher
{
    public string Hash(string p) { var salt = RandomNumberGenerator.GetBytes(16); return $"{Convert.ToBase64String(salt)}.{Convert.ToBase64String(Rfc2898DeriveBytes.Pbkdf2(p, salt, 100_000, HashAlgorithmName.SHA256, 32))}"; }
    public bool Verify(string p, string stored)
    { var parts = stored.Split('.'); if (parts.Length != 2) return false;
      var h = Rfc2898DeriveBytes.Pbkdf2(p, Convert.FromBase64String(parts[0]), 100_000, HashAlgorithmName.SHA256, 32);
      return CryptographicOperations.FixedTimeEquals(h, Convert.FromBase64String(parts[1])); }
}
public class TokenService(IOptions<JwtOptions> o) : ITokenService
{
    public LoginResponse Create(AppUser u)
    {
        var j = o.Value; var exp = DateTime.UtcNow.AddMinutes(j.Minutes);
        var creds = new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(j.Key)), SecurityAlgorithms.HmacSha256);
        // The token only identifies the user. Role and active/suspended state are re-read from the database on every request,
        // so suspending someone or changing their role takes effect immediately, not when the token expires.
        var t = new JwtSecurityToken(j.Issuer, j.Audience, [new Claim(JwtRegisteredClaimNames.Sub, u.Id.ToString()), new Claim(JwtRegisteredClaimNames.Email, u.Email)], expires: exp, signingCredentials: creds);
        return new(new JwtSecurityTokenHandler().WriteToken(t), exp, new UserInfo(u.Id, u.Email, u.Username, u.Role));
    }
}
