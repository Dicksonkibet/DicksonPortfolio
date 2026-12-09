using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Portfolio.Application;
using Portfolio.Domain;
namespace Portfolio.Infrastructure;
public class JwtOptions { public string Key { get; set; } = ""; public string Issuer { get; set; } = "portfolio"; public string Audience { get; set; } = "portfolio-admin"; public int Minutes { get; set; } = 60; }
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
    public LoginResponse Create(AdminUser u)
    {
        var j = o.Value; var exp = DateTime.UtcNow.AddMinutes(j.Minutes);
        var creds = new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(j.Key)), SecurityAlgorithms.HmacSha256);
        var t = new JwtSecurityToken(j.Issuer, j.Audience, [new Claim(JwtRegisteredClaimNames.Sub, u.Id.ToString()), new Claim(JwtRegisteredClaimNames.Email, u.Email)], expires: exp, signingCredentials: creds);
        return new(new JwtSecurityTokenHandler().WriteToken(t), exp);
    }
}
