using Portfolio.Domain;
namespace Portfolio.Application;

public record TicketDto(int Id, string Subject, string Message, string Status, string AdminReply, DateTime CreatedAt, DateTime? RepliedAt);
public record AdminTicketDto(int Id, int UserId, string Username, string Email, string Subject, string Message, string Status, string AdminReply, DateTime CreatedAt, DateTime? RepliedAt);
public record NewTicketRequest(string Subject, string Message);
public record ReplyTicketRequest(string? AdminReply, string Status);

public interface ISupportService
{
    // signed-in user
    Task<IReadOnlyList<TicketDto>> MineAsync(CancellationToken ct);
    Task<TicketDto> CreateAsync(NewTicketRequest r, CancellationToken ct);
    // superadmin
    Task<IReadOnlyList<AdminTicketDto>> AllAsync(CancellationToken ct);
    Task ReplyAsync(int id, ReplyTicketRequest r, CancellationToken ct);
}

public class SupportService(IRepository<SupportTicket> tickets, IRepository<AppUser> users, ICurrentUser me) : ISupportService
{
    const int MaxOpenPerUser = 5;
    static TicketDto ToDto(SupportTicket t) => new(t.Id, t.Subject, t.Message, t.Status, t.AdminReply, t.CreatedAt, t.RepliedAt);

    public async Task<IReadOnlyList<TicketDto>> MineAsync(CancellationToken ct)
    {
        var uid = me.Id;
        return (await tickets.ListAsync(x => x.UserId == uid, ct)).OrderByDescending(x => x.CreatedAt).Select(ToDto).ToList();
    }

    public async Task<TicketDto> CreateAsync(NewTicketRequest r, CancellationToken ct)
    {
        var uid = me.Id;
        var subject = (r.Subject ?? "").Trim(); var message = (r.Message ?? "").Trim();
        if (subject.Length is 0 or > 150) throw new ServiceException(400, "Subject is required (max 150 chars).");
        if (message.Length is 0 or > 2000) throw new ServiceException(400, "Message is required (max 2000 chars).");
        if (await tickets.CountAsync(x => x.UserId == uid && x.Status == TicketStatus.Open, ct) >= MaxOpenPerUser)
            throw new ServiceException(400, $"You already have {MaxOpenPerUser} open requests. Please wait for a reply first.");
        var t = new SupportTicket { UserId = uid, Subject = subject, Message = message };
        await tickets.AddAsync(t, ct);
        return ToDto(t);
    }

    public async Task<IReadOnlyList<AdminTicketDto>> AllAsync(CancellationToken ct)
    {
        var all = (await tickets.ListAsync(null, ct)).OrderBy(x => x.Status == TicketStatus.Open ? 0 : 1).ThenByDescending(x => x.CreatedAt).ToList();
        var ids = all.Select(x => x.UserId).Distinct().ToList();
        var names = (await users.ListAsync(u => ids.Contains(u.Id), ct)).ToDictionary(u => u.Id);
        return all.Select(t => new AdminTicketDto(t.Id, t.UserId, names.TryGetValue(t.UserId, out var u) ? u.Username : "(deleted)", u?.Email ?? "",
            t.Subject, t.Message, t.Status, t.AdminReply, t.CreatedAt, t.RepliedAt)).ToList();
    }

    public async Task ReplyAsync(int id, ReplyTicketRequest r, CancellationToken ct)
    {
        var t = await tickets.GetByIdAsync(id, ct) ?? throw new ServiceException(404, "Request not found.");
        if (!TicketStatus.IsValid(r.Status)) throw new ServiceException(400, "Status must be 'open' or 'resolved'.");
        var reply = (r.AdminReply ?? "").Trim();
        if (reply.Length > 2000) throw new ServiceException(400, "Reply is too long (max 2000 chars).");
        if (reply != t.AdminReply) { t.AdminReply = reply; t.RepliedAt = reply.Length == 0 ? null : DateTime.UtcNow; }
        t.Status = r.Status;
        await tickets.UpdateAsync(t, ct);
    }
}
