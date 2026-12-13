using Portfolio.Domain;
namespace Portfolio.Application;

// ---------- superadmin settings ----------
/// <summary>Provider is local, s3 or cloudinary. AccessKeyId/secret double as the Cloudinary API key/secret.</summary>
public record StorageSettingsDto(string Provider, string Endpoint, string Region, string Bucket, string CloudName, string AccessKeyId, bool HasSecret, string PublicBaseUrl, bool ForcePathStyle, int MaxPhotoKb);
/// <summary>SecretAccessKey left empty means "keep the saved one". The saved secret is never sent back to the browser.</summary>
public record SaveStorageRequest(string Provider, string? Endpoint, string? Region, string? Bucket, string? CloudName, string? AccessKeyId, string? SecretAccessKey, string? PublicBaseUrl, bool ForcePathStyle, int MaxPhotoKb);
public record StorageTestResult(bool Ok, string Message);
public record SiteSettingsDto(string SupportEmail);
public record EmailSettingsDto(string FromEmail, string FromName, string SiteUrl, bool HasApiKey, bool Configured);
/// <summary>ApiKey left empty means "keep the saved one".</summary>
public record SaveEmailRequest(string? FromEmail, string? FromName, string? SiteUrl, string? ApiKey);
public record TestEmailRequest(string ToEmail);

public interface ISettingsService
{
    Task<StorageSettingsDto> GetStorageAsync(CancellationToken ct);
    Task SaveStorageAsync(SaveStorageRequest r, CancellationToken ct);
    Task<StorageTestResult> TestStorageAsync(CancellationToken ct);
    Task<SiteSettingsDto> GetSiteAsync(CancellationToken ct);
    Task SaveSiteAsync(SiteSettingsDto r, CancellationToken ct);
    Task<EmailSettingsDto> GetEmailAsync(CancellationToken ct);
    Task SaveEmailAsync(SaveEmailRequest r, CancellationToken ct);
    Task<StorageTestResult> TestEmailAsync(string toEmail, CancellationToken ct);
}

// ---------- photo storage ----------
/// <summary>Where photo files physically live. Which backend is used is a superadmin setting.</summary>
public interface IPhotoStorage
{
    Task<int> MaxPhotoBytesAsync(CancellationToken ct);
    /// <summary>Stores the file and returns the public URL to keep in the database.</summary>
    Task<string> SaveAsync(string key, byte[] data, string contentType, CancellationToken ct);
    /// <summary>Best effort: URLs that don't belong to a known storage (or data: URLs) are ignored.</summary>
    Task DeleteAsync(string url, CancellationToken ct);
}

public record PhotoResult(string Url);
public interface IPhotoService
{
    Task<PhotoResult> UploadAsync(Stream data, CancellationToken ct);
    Task RemoveAsync(CancellationToken ct);
}

public class PhotoService(IPhotoStorage storage, IRepository<AppUser> users, IRepository<Profile> profiles, IRepository<ActivityLog> log, ICurrentUser me) : IPhotoService
{
    static (string Type, string Ext)? Sniff(byte[] b)
    {
        if (b.Length < 12) return null;
        if (b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF) return ("image/jpeg", "jpg");
        if (b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47) return ("image/png", "png");
        if (b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return ("image/webp", "webp");
        return null;
    }

    async Task<(AppUser User, Profile Profile)> LoadAsync(CancellationToken ct)
    {
        var u = await users.GetByIdAsync(me.Id, ct) ?? throw new ServiceException(401, "Account not found.");
        if (!u.CanEdit) throw new ServiceException(403, "Your account is read-only right now. Contact the administrator to make changes.");
        if (!u.CanUploadPhoto) throw new ServiceException(403, "Photo uploads are disabled for your account.");
        var uid = u.Id;
        var p = await profiles.FirstOrDefaultAsync(x => x.OwnerId == uid, ct) ?? throw new ServiceException(400, "Create your profile first.");
        return (u, p);
    }

    public async Task<PhotoResult> UploadAsync(Stream data, CancellationToken ct)
    {
        var (u, profile) = await LoadAsync(ct);
        var max = await storage.MaxPhotoBytesAsync(ct);
        using var ms = new MemoryStream();
        var buf = new byte[81920]; int n;
        while ((n = await data.ReadAsync(buf, ct)) > 0)
        {
            ms.Write(buf, 0, n);
            if (ms.Length > max) throw new ServiceException(413, $"Photo is too large (max {max / 1024} KB).");
        }
        var bytes = ms.ToArray();
        // Trust the file's own bytes, not the filename or the browser-supplied content type.
        var (type, ext) = Sniff(bytes) ?? throw new ServiceException(400, "Photo must be a JPEG, PNG or WebP image.");

        var old = profile.Photo;
        var url = await storage.SaveAsync($"photos/{u.Id}/{Guid.NewGuid():N}.{ext}", bytes, type, ct);
        profile.Photo = url;
        await profiles.UpdateAsync(profile, ct);
        await Forget(old, ct);
        await log.AddAsync(new ActivityLog { UserId = u.Id, Action = "update", Entity = nameof(Profile), EntityId = profile.Id }, ct);
        return new PhotoResult(url);
    }

    public async Task RemoveAsync(CancellationToken ct)
    {
        var (u, profile) = await LoadAsync(ct);
        var old = profile.Photo;
        if (string.IsNullOrEmpty(old)) return;
        profile.Photo = "";
        await profiles.UpdateAsync(profile, ct);
        await Forget(old, ct);
        await log.AddAsync(new ActivityLog { UserId = u.Id, Action = "update", Entity = nameof(Profile), EntityId = profile.Id }, ct);
    }

    // A failed cleanup must never fail the user's action; at worst an orphan file stays in storage.
    async Task Forget(string url, CancellationToken ct) { try { await storage.DeleteAsync(url, ct); } catch { } }
}
