using System.Globalization;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using Portfolio.Application;
using Portfolio.Domain;
namespace Portfolio.Infrastructure;

/// <summary>Stored as JSON in AppSettings["storage"]. The secret is kept encrypted (SecretEnc).</summary>
public class StorageConfig
{
    public string Provider { get; set; } = "local";          // local | s3
    public string Endpoint { get; set; } = "";               // S3-compatible endpoint, e.g. https://<account>.r2.cloudflarestorage.com
    public string Region { get; set; } = "auto";
    public string Bucket { get; set; } = "";
    public string AccessKeyId { get; set; } = "";
    public string SecretEnc { get; set; } = "";
    public string PublicBaseUrl { get; set; } = "";          // where browsers fetch files from, e.g. https://pub-xxxx.r2.dev
    public bool ForcePathStyle { get; set; } = true;
    public int MaxPhotoKb { get; set; } = 2048;
}
public class SiteConfig { public string SupportEmail { get; set; } = ""; }

public class AppSettingsStore(AppDbContext db)
{
    public async Task<T?> GetAsync<T>(string name, CancellationToken ct) where T : class
    {
        var row = await db.AppSettings.AsNoTracking().FirstOrDefaultAsync(x => x.Name == name, ct);
        if (row is null) return null;
        try { return JsonSerializer.Deserialize<T>(row.Value); } catch (JsonException) { return null; }
    }
    public async Task SetAsync<T>(string name, T value, CancellationToken ct)
    {
        var json = JsonSerializer.Serialize(value);
        var row = await db.AppSettings.FirstOrDefaultAsync(x => x.Name == name, ct);
        if (row is null) db.AppSettings.Add(new AppSetting { Name = name, Value = json }); else row.Value = json;
        await db.SaveChangesAsync(ct);
    }
}

/// <summary>AES-GCM encryption for the storage secret, keyed from Jwt:Key. Rotating Jwt:Key means the secret must be re-entered.</summary>
public class SecretProtector(IOptions<JwtOptions> jwt)
{
    readonly byte[] key = SHA256.HashData(Encoding.UTF8.GetBytes(jwt.Value.Key + "|storage-secret"));
    public string Protect(string plain)
    {
        if (plain.Length == 0) return "";
        var nonce = RandomNumberGenerator.GetBytes(12); var pt = Encoding.UTF8.GetBytes(plain);
        var ct = new byte[pt.Length]; var tag = new byte[16];
        using var a = new AesGcm(key, 16); a.Encrypt(nonce, pt, ct, tag);
        return Convert.ToBase64String(nonce.Concat(tag).Concat(ct).ToArray());
    }
    public string Unprotect(string s)
    {
        if (string.IsNullOrEmpty(s)) return "";
        var all = Convert.FromBase64String(s);
        var ct = all[28..]; var pt = new byte[ct.Length];
        using var a = new AesGcm(key, 16); a.Decrypt(all[..12], ct, all[12..28], pt);
        return Encoding.UTF8.GetString(pt);
    }
}

/// <summary>AWS Signature Version 4, enough to PUT/DELETE objects on any S3-compatible service (AWS S3, Cloudflare R2, Backblaze B2, Wasabi, MinIO...).</summary>
public static class SigV4
{
    static byte[] Hmac(byte[] key, string data) => HMACSHA256.HashData(key, Encoding.UTF8.GetBytes(data));
    public static string Hex(byte[] b) => Convert.ToHexString(b).ToLowerInvariant();
    public static string Sha256Hex(byte[] data) => Hex(SHA256.HashData(data));

    /// <param name="headers">Lower-case header names to the values being signed; must include host and x-amz-date.</param>
    public static string Authorization(string method, string canonicalPath, string canonicalQuery, SortedDictionary<string, string> headers,
        string payloadHash, string accessKey, string secret, string region, string service, string amzDate)
    {
        var signed = string.Join(";", headers.Keys);
        var canonicalHeaders = string.Concat(headers.Select(h => $"{h.Key}:{h.Value}\n"));
        var canonical = $"{method}\n{canonicalPath}\n{canonicalQuery}\n{canonicalHeaders}\n{signed}\n{payloadHash}";
        var date = amzDate[..8];
        var scope = $"{date}/{region}/{service}/aws4_request";
        var toSign = $"AWS4-HMAC-SHA256\n{amzDate}\n{scope}\n{Sha256Hex(Encoding.UTF8.GetBytes(canonical))}";
        var k = Hmac(Hmac(Hmac(Hmac(Encoding.UTF8.GetBytes("AWS4" + secret), date), region), service), "aws4_request");
        return $"AWS4-HMAC-SHA256 Credential={accessKey}/{scope}, SignedHeaders={signed}, Signature={Hex(Hmac(k, toSign))}";
    }
}

public class S3Client(HttpClient http)
{
    public Task PutAsync(StorageConfig c, string secret, string key, byte[] data, string contentType, CancellationToken ct) => SendAsync(HttpMethod.Put, c, secret, key, data, contentType, ct);
    public Task DeleteAsync(StorageConfig c, string secret, string key, CancellationToken ct) => SendAsync(HttpMethod.Delete, c, secret, key, [], null, ct);

    /// <summary>HTTP status of a plain GET, used to check that the public base URL really serves the files.</summary>
    public async Task<int> StatusOfAsync(string url, CancellationToken ct)
    {
        try { using var res = await http.GetAsync(url, HttpCompletionOption.ResponseHeadersRead, ct); return (int)res.StatusCode; }
        catch (HttpRequestException) { return 0; }
    }

    async Task SendAsync(HttpMethod method, StorageConfig c, string secret, string key, byte[] data, string? contentType, CancellationToken ct)
    {
        var endpoint = new Uri(c.Endpoint);
        var encodedKey = string.Join("/", key.Split('/').Select(Uri.EscapeDataString));
        string host, path;
        if (c.ForcePathStyle) { host = endpoint.Authority; path = $"/{Uri.EscapeDataString(c.Bucket)}/{encodedKey}"; }
        else { host = $"{c.Bucket}.{endpoint.Authority}"; path = $"/{encodedKey}"; }
        var uri = new Uri($"{endpoint.Scheme}://{host}{path}");

        var amzDate = DateTime.UtcNow.ToString("yyyyMMdd'T'HHmmss'Z'", CultureInfo.InvariantCulture);
        var hash = SigV4.Sha256Hex(data);
        var headers = new SortedDictionary<string, string>(StringComparer.Ordinal) { ["host"] = uri.Authority, ["x-amz-content-sha256"] = hash, ["x-amz-date"] = amzDate };
        var auth = SigV4.Authorization(method.Method, path, "", headers, hash, c.AccessKeyId, secret, string.IsNullOrWhiteSpace(c.Region) ? "auto" : c.Region, "s3", amzDate);

        using var req = new HttpRequestMessage(method, uri);
        req.Headers.TryAddWithoutValidation("x-amz-date", amzDate);
        req.Headers.TryAddWithoutValidation("x-amz-content-sha256", hash);
        req.Headers.TryAddWithoutValidation("Authorization", auth);
        if (method == HttpMethod.Put)
        {
            req.Content = new ByteArrayContent(data);
            req.Content.Headers.ContentType = MediaTypeHeaderValue.Parse(contentType ?? "application/octet-stream");
            req.Headers.CacheControl = new CacheControlHeaderValue { Public = true, MaxAge = TimeSpan.FromDays(365) };   // keys are unique per upload, so files never change
        }
        try
        {
            using var res = await http.SendAsync(req, ct);
            if (res.IsSuccessStatusCode) return;
            var body = await res.Content.ReadAsStringAsync(ct);
            throw new ServiceException(502, $"Storage answered {(int)res.StatusCode}. {(body.Length > 300 ? body[..300] : body)}".Trim());
        }
        catch (HttpRequestException ex) { throw new ServiceException(502, $"Could not reach the storage endpoint: {ex.Message}"); }
        catch (TaskCanceledException) when (!ct.IsCancellationRequested) { throw new ServiceException(502, "The storage endpoint timed out."); }
    }
}

/// <summary>Folder for the "local" provider (served by the API at /uploads). Override with Storage__LocalPath, e.g. a Render persistent disk.</summary>
public class LocalFiles(IConfiguration cfg, IHostEnvironment env)
{
    public string Root => Path.GetFullPath(cfg["Storage:LocalPath"] is { Length: > 0 } p ? p : Path.Combine(env.ContentRootPath, "uploads"));
}

/// <summary>Reads the superadmin's storage setting on every call, so changing it applies immediately without a redeploy.</summary>
public class ConfigurablePhotoStorage(AppSettingsStore store, SecretProtector prot, S3Client s3, LocalFiles local, IHttpContextAccessor http) : IPhotoStorage
{
    public async Task<StorageConfig> ConfigAsync(CancellationToken ct) => await store.GetAsync<StorageConfig>("storage", ct) ?? new StorageConfig();

    string Secret(StorageConfig c)
    {
        try { return prot.Unprotect(c.SecretEnc); }
        catch (Exception ex) when (ex is CryptographicException or FormatException)
        { throw new ServiceException(500, "The saved storage secret can no longer be decrypted (Jwt:Key changed?). Re-enter it in Settings."); }
    }

    string LocalPath(string key)
    {
        var root = local.Root; var p = Path.GetFullPath(Path.Combine(root, key));
        if (!p.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.Ordinal)) throw new ServiceException(400, "Invalid file key.");
        return p;
    }

    public async Task<int> MaxPhotoBytesAsync(CancellationToken ct) => Math.Clamp((await ConfigAsync(ct)).MaxPhotoKb, 100, 10240) * 1024;

    public async Task<string> SaveAsync(string key, byte[] data, string contentType, CancellationToken ct)
    {
        var c = await ConfigAsync(ct);
        if (c.Provider == "s3")
        {
            await s3.PutAsync(c, Secret(c), key, data, contentType, ct);
            return $"{c.PublicBaseUrl.TrimEnd('/')}/{key}";
        }
        var path = LocalPath(key);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        await File.WriteAllBytesAsync(path, data, ct);
        var req = http.HttpContext?.Request ?? throw new ServiceException(500, "No request context for building the file URL.");
        return $"{req.Scheme}://{req.Host}/uploads/{key}";
    }

    public async Task DeleteAsync(string url, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(url)) return;
        var c = await ConfigAsync(ct);
        var baseUrl = c.PublicBaseUrl.TrimEnd('/');
        if (c.Provider == "s3" && baseUrl.Length > 0 && url.StartsWith(baseUrl + "/", StringComparison.Ordinal))
        {
            await s3.DeleteAsync(c, Secret(c), Uri.UnescapeDataString(url[(baseUrl.Length + 1)..]), ct);
            return;
        }
        // Files from a previous provider are only removed when they are local; others are left alone.
        var i = url.IndexOf("/uploads/", StringComparison.Ordinal);
        if (i < 0) return;
        try { var p = LocalPath(Uri.UnescapeDataString(url[(i + 9)..])); if (File.Exists(p)) File.Delete(p); }
        catch (ServiceException) { }
    }

    public Task<int> PublicStatusAsync(string url, CancellationToken ct) => s3.StatusOfAsync(url, ct);
}

public class SettingsService(AppSettingsStore store, SecretProtector prot, ConfigurablePhotoStorage storage) : ISettingsService
{
    static bool IsHttpUrl(string s) => Uri.TryCreate(s, UriKind.Absolute, out var u) && (u.Scheme == Uri.UriSchemeHttp || u.Scheme == Uri.UriSchemeHttps);

    public async Task<StorageSettingsDto> GetStorageAsync(CancellationToken ct)
    {
        var c = await storage.ConfigAsync(ct);
        return new StorageSettingsDto(c.Provider, c.Endpoint, c.Region, c.Bucket, c.AccessKeyId, c.SecretEnc.Length > 0, c.PublicBaseUrl, c.ForcePathStyle, c.MaxPhotoKb);
    }

    public async Task SaveStorageAsync(SaveStorageRequest r, CancellationToken ct)
    {
        var cur = await storage.ConfigAsync(ct);
        var provider = (r.Provider ?? "").Trim().ToLowerInvariant();
        if (provider is not ("local" or "s3")) throw new ServiceException(400, "Provider must be 'local' or 's3'.");
        if (r.MaxPhotoKb is < 100 or > 10240) throw new ServiceException(400, "Max photo size must be between 100 and 10240 KB.");
        var n = new StorageConfig
        {
            Provider = provider, MaxPhotoKb = r.MaxPhotoKb, ForcePathStyle = r.ForcePathStyle,
            Endpoint = (r.Endpoint ?? "").Trim().TrimEnd('/'), Region = string.IsNullOrWhiteSpace(r.Region) ? "auto" : r.Region.Trim(),
            Bucket = (r.Bucket ?? "").Trim(), AccessKeyId = (r.AccessKeyId ?? "").Trim(), PublicBaseUrl = (r.PublicBaseUrl ?? "").Trim().TrimEnd('/'),
            SecretEnc = string.IsNullOrWhiteSpace(r.SecretAccessKey) ? cur.SecretEnc : prot.Protect(r.SecretAccessKey.Trim()),
        };
        if (provider == "s3")
        {
            if (!IsHttpUrl(n.Endpoint)) throw new ServiceException(400, "Endpoint must be a full URL, e.g. https://<account>.r2.cloudflarestorage.com");
            if (n.Bucket.Length == 0) throw new ServiceException(400, "Bucket name is required.");
            if (n.AccessKeyId.Length == 0 || n.SecretEnc.Length == 0) throw new ServiceException(400, "Access key id and secret access key are required.");
            if (!IsHttpUrl(n.PublicBaseUrl)) throw new ServiceException(400, "Public base URL must be a full URL, e.g. https://pub-xxxx.r2.dev");
        }
        await store.SetAsync("storage", n, ct);
    }

    public async Task<StorageTestResult> TestStorageAsync(CancellationToken ct)
    {
        try
        {
            var c = await storage.ConfigAsync(ct);
            var url = await storage.SaveAsync($"healthcheck/{Guid.NewGuid():N}.txt", Encoding.UTF8.GetBytes("ok"), "text/plain", ct);
            var status = c.Provider == "s3" ? await storage.PublicStatusAsync(url, ct) : 200;
            await storage.DeleteAsync(url, ct);
            if (status == 200) return new(true, c.Provider == "s3" ? "Upload, public download and delete all worked." : "Local storage works. Remember: files are lost if the server disk is not persistent.");
            return new(false, $"Upload worked, but the public URL returned {(status == 0 ? "no response" : status.ToString())}. Check 'Public base URL' and that public access is enabled on the bucket.");
        }
        catch (ServiceException ex) { return new(false, ex.Message); }
        catch (Exception ex) { return new(false, ex.Message); }
    }

    public async Task<SiteSettingsDto> GetSiteAsync(CancellationToken ct) => new((await store.GetAsync<SiteConfig>("site", ct))?.SupportEmail ?? "");

    public async Task SaveSiteAsync(SiteSettingsDto r, CancellationToken ct)
    {
        var email = (r.SupportEmail ?? "").Trim();
        if (email.Length > 0 && (email.Length > 254 || !System.Net.Mail.MailAddress.TryCreate(email, out _))) throw new ServiceException(400, "Support email is not valid.");
        await store.SetAsync("site", new SiteConfig { SupportEmail = email }, ct);
    }
}
