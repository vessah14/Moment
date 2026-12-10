using backend_EventMoment.Data;
using backend_EventMoment.Dtos;
using backend_EventMoment.Models;
using backend_EventMoment.Services;

namespace backend_EventMoment.Tests;

public class WishServiceTests
{
    private readonly string _db = Guid.NewGuid().ToString();

    private AdminDbContext Context(Guid? organizerId = null) => TestDbContextFactory.CreateAdminContext(organizerId, _db);

    private Guid SeedOrganizer(bool active = true, bool verified = true)
    {
        var id = Guid.NewGuid();
        using var context = Context();
        context.Organizers.Add(new Utilisateur { Id = id, Email = $"{id}@test.cm", PasswordHash = "x", FullName = "Grace N.", IsActive = active });
        if (verified)
            context.OrganizerEmailVerifications.Add(new OrganizerEmailVerification { OrganizerId = id, VerifiedAt = DateTimeOffset.UtcNow });
        context.SaveChanges();
        return id;
    }

    private Task<WishPageDto> CreatePage(Guid id, string name = "Grâce") =>
        new WishService(Context(id)).CreatePageAsync(new CreateWishPageDto { DisplayName = name }, id);

    [Fact]
    public async Task SignedAndAnonymousWishes_ReachOnlyTheOwner()
    {
        var owner = SeedOrganizer();
        var other = SeedOrganizer();
        var page = await CreatePage(owner);
        Assert.Matches("^grace-[0-9a-f]{6}$", page.Slug);
        Assert.Equal(page, await CreatePage(owner, "Autre")); // un seul lien par compte

        var visitor = new WishService(Context());
        Assert.Equal("Grâce", (await visitor.GetPublicAsync(page.Slug))!.DisplayName);
        Assert.True(await visitor.CreatePublicAsync(page.Slug, new CreateWishDto { AuthorName = "  Paul ", Message = " Joyeux Noël ! " }));
        Assert.True(await visitor.CreatePublicAsync(page.Slug, new CreateWishDto { AuthorName = " ", Message = "Regarde www.arnaque.com" }));

        var mine = (await new WishService(Context(owner)).GetMineAsync(owner)).Wishes;
        Assert.Equal("Joyeux Noël !", Assert.Single(mine, w => w.AuthorName == "Paul").Message);
        Assert.Equal(WishAlerts.Link, Assert.Single(mine, w => w.AuthorName == null).Alert);

        Assert.Empty((await new WishService(Context(other)).GetMineAsync(other)).Wishes);
        Assert.False(await new WishService(Context(other)).DeleteAsync(mine[0].Id, other));
        Assert.True(await new WishService(Context(owner)).DeleteAsync(mine[0].Id, owner));
        Assert.Single((await new WishService(Context(owner)).GetMineAsync(owner)).Wishes);
    }

    [Fact]
    public async Task ClosedLinkOrInactiveAccount_RefusesWishes()
    {
        var owner = SeedOrganizer();
        var page = await CreatePage(owner);
        var wish = new CreateWishDto { Message = "Bonne année" };

        await new WishService(Context(owner)).SetOpenAsync(false, owner);
        Assert.Null(await new WishService(Context()).GetPublicAsync(page.Slug));
        Assert.False(await new WishService(Context()).CreatePublicAsync(page.Slug, wish));

        await new WishService(Context(owner)).SetOpenAsync(true, owner);
        Assert.True(await new WishService(Context()).CreatePublicAsync(page.Slug, wish));

        var inactive = await CreatePage(SeedOrganizer(active: false));
        Assert.False(await new WishService(Context()).CreatePublicAsync(inactive.Slug, wish));
    }

    [Fact]
    public async Task CreatePage_NeedsAVerifiedEmail_AndAPlainName()
    {
        await Assert.ThrowsAsync<InvalidOperationException>(() => CreatePage(SeedOrganizer(verified: false)));
        await Assert.ThrowsAsync<InvalidOperationException>(() => CreatePage(SeedOrganizer(), "gagne sur www.arnaque.com"));
    }
}
