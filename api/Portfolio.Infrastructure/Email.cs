using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Portfolio.Application;
using Portfolio.Domain;
namespace Portfolio.Infrastructure;

/// <summary>Stored as JSON in AppSettings["email"]. Anything left empty falls back to config: Brevo:ApiKey, Email:FromEmail, Email:FromName, App:BaseUrl.</summary>
public class EmailConfig
{
    public string FromEmail { get; set; } = "";
    public string FromName { get; set; } = "";
    public string SiteUrl { get; set; } = "";
    public string ApiKeyEnc { get; set; } = "";
}
public record ResolvedEmail(string ApiKey, string FromEmail, string FromName, string SiteUrl);

/// <summary>Brevo transactional email API (https://developers.brevo.com/reference/sendtransacemail).</summary>
public class BrevoClient(HttpClient http)
{
    public async Task SendAsync(ResolvedEmail c, string toEmail, string toName, string subject, string html, string text, CancellationToken ct)
    {
        var payload = new { sender = new { name = c.FromName, email = c.FromEmail }, to = new[] { new { email = toEmail, name = toName } }, subject, htmlContent = html, textContent = text };
        using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.brevo.com/v3/smtp/email") { Content = JsonContent.Create(payload) };
        req.Headers.TryAddWithoutValidation("api-key", c.ApiKey);
        req.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        try
        {
            using var res = await http.SendAsync(req, ct);
            if (res.IsSuccessStatusCode) return;
            var body = await res.Content.ReadAsStringAsync(ct);
            var msg = body.Length > 300 ? body[..300] : body;
            try { using var d = JsonDocument.Parse(body); if (d.RootElement.TryGetProperty("message", out var m) && m.GetString() is { Length: > 0 } t) msg = t; } catch (JsonException) { }
            throw new ServiceException(502, $"Brevo answered {(int)res.StatusCode}: {msg}");
        }
        catch (HttpRequestException ex) { throw new ServiceException(502, $"Could not reach Brevo: {ex.Message}"); }
        catch (TaskCanceledException) when (!ct.IsCancellationRequested) { throw new ServiceException(502, "Brevo timed out."); }
    }
}

public class EmailService(AppSettingsStore store, SecretProtector prot, BrevoClient brevo, IConfiguration cfg, ILogger<EmailService> log) : IEmailService
{
    const string SiteName = "DevKen Portfolio";

    public async Task<ResolvedEmail> ResolveAsync(CancellationToken ct)
    {
        var c = await store.GetAsync<EmailConfig>("email", ct) ?? new EmailConfig();
        string key;
        try { key = c.ApiKeyEnc.Length > 0 ? prot.Unprotect(c.ApiKeyEnc) : (cfg["Brevo:ApiKey"] ?? ""); }
        catch (Exception ex) when (ex is CryptographicException or FormatException) { key = ""; }   // Jwt:Key changed: treated as not configured until re-entered
        string pick(string saved, string? fallback) => string.IsNullOrWhiteSpace(saved) ? (fallback ?? "") : saved;
        var site = pick(c.SiteUrl, cfg["App:BaseUrl"]);
        if (site.Length == 0) site = cfg.GetSection("Cors:Origins").Get<string[]>()?.FirstOrDefault() ?? "http://localhost:4200";
        return new ResolvedEmail(key.Trim(), pick(c.FromEmail, cfg["Email:FromEmail"]).Trim(), pick(c.FromName, cfg["Email:FromName"] ?? SiteName).Trim(), site.TrimEnd('/'));
    }

    public async Task<bool> IsConfiguredAsync(CancellationToken ct) { var r = await ResolveAsync(ct); return r.ApiKey.Length > 0 && r.FromEmail.Length > 0; }

    async Task DeliverAsync(string toEmail, string toName, string subject, string html, string text, CancellationToken ct)
    {
        var r = await ResolveAsync(ct);
        if (r.ApiKey.Length == 0 || r.FromEmail.Length == 0) throw new ServiceException(503, "Email is not configured.");
        try { await brevo.SendAsync(r, toEmail, toName, subject, html, text, ct); }
        catch (ServiceException ex) { log.LogWarning("Email to {To} failed: {Message}", toEmail, ex.Message); throw; }
    }

    public async Task SendVerificationAsync(AppUser u, string raw, CancellationToken ct)
    {
        var link = $"{(await ResolveAsync(ct)).SiteUrl}/verify-email?token={Uri.EscapeDataString(raw)}";
        await DeliverAsync(u.Email, u.Username, $"Confirm your email for {SiteName}",
            Layout("Confirm your email", $"Hi {WebUtility.HtmlEncode(u.Username)}, welcome! Please confirm your email address to activate your account.", "Confirm email", link, "This link works for 48 hours. If you didn't create an account, you can ignore this email."),
            $"Hi {u.Username}, welcome! Confirm your email to activate your account: {link}\n\nThis link works for 48 hours. If you didn't create an account, ignore this email.", ct);
    }

    public async Task SendPasswordResetAsync(AppUser u, string raw, CancellationToken ct)
    {
        var link = $"{(await ResolveAsync(ct)).SiteUrl}/reset-password?token={Uri.EscapeDataString(raw)}";
        await DeliverAsync(u.Email, u.Username, $"Reset your {SiteName} password",
            Layout("Reset your password", $"Hi {WebUtility.HtmlEncode(u.Username)}, we received a request to reset your password. Click the button to choose a new one.", "Choose a new password", link, "This link works for 1 hour and can be used once. If you didn't ask for this, you can safely ignore this email - your password won't change."),
            $"Hi {u.Username}, reset your password here: {link}\n\nThis link works for 1 hour. If you didn't ask for this, ignore this email.", ct);
    }

    public async Task SendTestAsync(string toEmail, CancellationToken ct) =>
        await DeliverAsync(toEmail, toEmail, $"Test email from {SiteName}",
            Layout("It works", "This is a test email. Your Brevo settings are correct and emails can be delivered.", "Open the site", (await ResolveAsync(ct)).SiteUrl, "You received this because a superadmin pressed 'Send test email'."),
            "This is a test email from your portfolio platform. Your Brevo settings are correct.", ct);

    static string Layout(string title, string intro, string button, string link, string footer)
    {
        var l = WebUtility.HtmlEncode(link);
        return $"""
<!doctype html><html><body style="margin:0;padding:24px;background:#f4f6f5;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111827">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="480" cellspacing="0" cellpadding="0" style="max-width:480px;background:#ffffff;border-radius:16px;border:1px solid #e3e8e6">
<tr><td style="padding:28px 28px 8px;font-size:15px;font-weight:700;color:#0f9d77">{SiteName}</td></tr>
<tr><td style="padding:4px 28px 0;font-size:22px;font-weight:700">{WebUtility.HtmlEncode(title)}</td></tr>
<tr><td style="padding:12px 28px 0;font-size:15px;line-height:1.55;color:#374151">{intro}</td></tr>
<tr><td style="padding:22px 28px"><a href="{l}" style="display:inline-block;padding:13px 22px;border-radius:10px;background:#0f9d77;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px">{WebUtility.HtmlEncode(button)}</a></td></tr>
<tr><td style="padding:0 28px 8px;font-size:12px;color:#6b7280;line-height:1.5">Button not working? Paste this link into your browser:<br><a href="{l}" style="color:#0f9d77;word-break:break-all">{l}</a></td></tr>
<tr><td style="padding:12px 28px 26px;font-size:12px;color:#6b7280;line-height:1.5">{WebUtility.HtmlEncode(footer)}</td></tr>
</table></td></tr></table></body></html>
""";
    }
}
