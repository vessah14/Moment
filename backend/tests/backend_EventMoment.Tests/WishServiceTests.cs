using backend_EventMoment.Data;
using backend_EventMoment.Dtos;
using backend_EventMoment.Models;
using backend_EventMoment.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;

namespace backend_EventMoment.Tests;

public class WishServiceTests
{
    private readonly string _db = Guid.NewGuid().ToString();

    private AdminDbContext Context(Guid? organizerId = null) => TestDbContextFactory.CreateAdminContext(organizerId, _db);

    private WishService Service(Guid? organizerId = null) => new(Context(organizerId));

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

    private Task<WishPageDto> CreatePage(Guid id, string name = "Grâce", string? slug = null) =>
        Service(id).CreatePageAsync(new CreateWishPageDto { DisplayName = name, Slug = slug }, id);

    private async Task<List<WishDto>> Inbox(Guid owner) => (await Service(owner).GetMineAsync(owner)).Wishes;

    private static CreateWishDto Wish(string message = "Joyeux Noël !", string? author = null) => new() { Message = message, AuthorName = author };

    [Fact]
    public async Task SignedAndAnonymousWishes_ReachOnlyTheOwner()
    {
        var owner = SeedOrganizer();
        var other = SeedOrganizer();
        var page = await CreatePage(owner);
        Assert.Matches("^grace-[0-9a-f]{6}$", page.Slug);
        Assert.Equal(page, await CreatePage(owner, "Autre")); // un seul lien par compte

        Assert.Equal("Grâce", (await Service().GetPublicAsync(page.Slug))!.DisplayName);
        Assert.NotNull(await Service().CreatePublicAsync(page.Slug, Wish(" Joyeux Noël ! ", "  Paul ")));
        Assert.NotNull(await Service().CreatePublicAsync(page.Slug.ToUpperInvariant(), Wish("Bonne année", " "))); // majuscules tapées à la main

        var mine = await Inbox(owner);
        Assert.Equal("Joyeux Noël !", Assert.Single(mine, w => w.AuthorName == "Paul").Message);
        Assert.Single(mine, w => w.AuthorName == null);

        // La page publique ne dit rien des vœux reçus : ni texte, ni auteur, ni nombre.
        Assert.DoesNotContain(typeof(PublicWishPageDto).GetProperties(), p => p.Name.Contains("Wish"));
        var shown = System.Text.Json.JsonSerializer.Serialize(await Service().GetPublicAsync(page.Slug));
        Assert.DoesNotContain("Paul", shown);
        Assert.DoesNotContain("Joyeux", shown);

        Assert.Empty(await Inbox(other));
        Assert.False(await Service(other).DeleteAsync(mine[0].Id, other));
        Assert.False(await Service(other).ThankAsync(mine[0].Id, other));
        Assert.True(await Service(owner).DeleteAsync(mine[0].Id, owner));
        Assert.Single(await Inbox(owner));
    }

    [Fact]
    public async Task ClosedLinkOrInactiveAccount_RefusesWishes()
    {
        var owner = SeedOrganizer();
        var page = await CreatePage(owner);

        await Service(owner).UpdatePageAsync(new UpdateWishPageDto { IsOpen = false }, owner);
        Assert.Null(await Service().GetPublicAsync(page.Slug));
        Assert.Null(await Service().CreatePublicAsync(page.Slug, Wish()));

        await Service(owner).UpdatePageAsync(new UpdateWishPageDto { IsOpen = true }, owner);
        Assert.NotNull(await Service().CreatePublicAsync(page.Slug, Wish()));

        var inactive = await CreatePage(SeedOrganizer(active: false));
        Assert.Null(await Service().CreatePublicAsync(inactive.Slug, Wish()));
    }

    [Fact]
    public async Task CreatePage_NeedsAVerifiedEmail_AndAPlainName()
    {
        await Assert.ThrowsAsync<InvalidOperationException>(() => CreatePage(SeedOrganizer(verified: false)));
        await Assert.ThrowsAsync<InvalidOperationException>(() => CreatePage(SeedOrganizer(), "gagne sur www.arnaque.com"));
    }

    [Fact]
    public async Task ChosenSlug_IsUniqueAndChecked()
    {
        Assert.Equal("descapo", (await CreatePage(SeedOrganizer(), "Mr Descapo", "descapo")).Slug);
        await Assert.ThrowsAsync<InvalidOperationException>(() => CreatePage(SeedOrganizer(), "Autre", "descapo"));
        foreach (var refused in new[] { "ab", "Descapo", "a b c", "tbfmoment", "admin1", "support", "c0nn4rd", "677123456", "oki\n", new string('a', 21) })
            Assert.False((await Service().CheckSlugAsync(refused)).Available, refused);
        Assert.True((await Service().CheckSlugAsync("marie-claire_2.0")).Available);
    }

    [Theory]
    [InlineData("Appelle-moi au 677 12 34 56", WishFilter.ContactMessage)]
    [InlineData("Regarde www.arnaque.com", WishFilter.ContactMessage)]
    [InlineData("écris à paul@exemple", WishFilter.ContactMessage)]
    [InlineData("Espèce de c0nn4rd !", WishFilter.RefusedMessage)]
    [InlineData("Bande de crétins", WishFilter.RefusedMessage)]
    [InlineData("Bonne année 2026-2027, rendez-vous le 25-12-2026", null)]
    [InlineData("Je suis crevé mais heureux, joyeux Noël", null)]
    [InlineData("Continue de communiquer ta joie, mon ndolo unique", null)]
    public void Filter_RefusesContactsAndInsultsOnly(string text, string? expected) =>
        Assert.Equal(expected, WishFilter.Check(text));

    [Fact]
    public async Task SenderFollowsTheWish_WithItsToken()
    {
        var owner = SeedOrganizer();
        var page = await CreatePage(owner);
        var token = (await Service().CreatePublicAsync(page.Slug, Wish()))!.Token;
        Assert.Equal(new WishStatusDto(token, false, false), Assert.Single(await Service().GetStatusesAsync([token, "inconnu"])));

        var id = Assert.Single(await Inbox(owner)).Id;
        await Service(owner).MarkReadAsync(id, owner);
        Assert.Equal(new WishStatusDto(token, true, false), Assert.Single(await Service().GetStatusesAsync([token])));
        await Service(owner).ThankAsync(id, owner);
        Assert.Equal(new WishStatusDto(token, true, true), Assert.Single(await Service().GetStatusesAsync([token])));
    }

    [Fact]
    public async Task BlockedSender_LosesItsWishes_AndGetsTheUsualAnswer()
    {
        var owner = SeedOrganizer();
        var page = await CreatePage(owner);
        await Service().CreatePublicAsync(page.Slug, Wish(), "mechant");
        await Service().CreatePublicAsync(page.Slug, Wish(), "mechant");
        await Service().CreatePublicAsync(page.Slug, Wish("Bonne année", "Paul"), "gentil");

        var bad = (await Inbox(owner)).First(w => w.AuthorName == null);
        Assert.True(await Service(owner).BlockAsync(bad.Id, owner));
        Assert.Equal("Paul", Assert.Single(await Inbox(owner)).AuthorName);

        Assert.NotNull(await Service().CreatePublicAsync(page.Slug, Wish(), "mechant"));
        Assert.Single(await Inbox(owner));
    }

    [Fact]
    public async Task OneDevice_CannotFloodTheLinks()
    {
        var page = await CreatePage(SeedOrganizer());
        for (var i = 0; i < WishService.MaxPerDevicePerHour; i++)
            await Service().CreatePublicAsync(page.Slug, Wish(), "robot");
        await Assert.ThrowsAsync<TooManyWishesException>(() => Service().CreatePublicAsync(page.Slug, Wish(), "robot"));
        Assert.NotNull(await Service().CreatePublicAsync(page.Slug, Wish(), "autre"));
    }

    [Theory]
    [InlineData("41.202.219.1", true)]
    [InlineData("10.1.2.3", false)] // adresse du proxy, commune à tous les visiteurs
    public async Task IpLimit_AppliesToRealAddressesOnly(string ip, bool limited)
    {
        var page = await CreatePage(SeedOrganizer());
        for (var i = 0; i < WishService.MaxPerIpPerHour; i++)
            await Service().CreatePublicAsync(page.Slug, Wish(), $"tel-{i}", ip);
        var next = () => Service().CreatePublicAsync(page.Slug, Wish(), "tel-31", ip);
        if (limited)
            await Assert.ThrowsAsync<TooManyWishesException>(next);
        else
            Assert.NotNull(await next());
    }

    [Fact]
    public async Task ThreeDifferentReporters_SuspendTheLink()
    {
        var page = await CreatePage(SeedOrganizer());
        foreach (var ip in new[] { "1.1.1.1", "1.1.1.1", "1.1.1.1", "2.2.2.2" })
            Assert.True(await Service().ReportPageAsync(page.Slug, ip));
        Assert.NotNull(await Service().GetPublicAsync(page.Slug));
        Assert.True(await Service().ReportPageAsync(page.Slug, "3.3.3.3"));
        Assert.Null(await Service().GetPublicAsync(page.Slug));
    }

    [Fact]
    public async Task EmailAlert_GoesOutOncePerHour_WithoutTheWish_AndCanBeStopped()
    {
        var owner = SeedOrganizer();
        var page = await CreatePage(owner);
        await Service().CreatePublicAsync(page.Slug, Wish("Surprise secrète"));
        var email = new FakeEmailSender();
        async Task Run(DateTimeOffset now)
        {
            using var db = Context();
            await WishAlertDispatcher.SendDueAsync(db, new WishService(db), email, "https://tbf.example", now);
        }

        var now = DateTimeOffset.UtcNow;
        await Run(now);
        await Service().CreatePublicAsync(page.Slug, Wish());
        await Run(now.AddMinutes(10)); // moins d'une heure après
        Assert.Single(email.Sent);
        await Run(now.AddHours(2));
        await Run(now.AddHours(4)); // rien de nouveau depuis
        Assert.Equal(2, email.Sent.Count);
        var sent = email.Sent[0];
        Assert.Equal($"{owner}@test.cm", sent.To);
        Assert.DoesNotContain("Surprise", sent.Body);

        var token = Service().UnsubscribeToken(owner);
        Assert.Contains(token, sent.Body);
        Assert.False(await Service().UnsubscribeAsync(token[..^1] + (token[^1] == '0' ? '1' : '0')));
        Assert.True((await Service(owner).GetMineAsync(owner)).Page!.EmailAlerts);
        Assert.True(await Service().UnsubscribeAsync(token));
        Assert.False((await Service(owner).GetMineAsync(owner)).Page!.EmailAlerts);
    }

    [Fact]
    public async Task BusinessLink_ShowsItsColorAndLogo_AndReplacesTheOldLogo()
    {
        var shop = SeedOrganizer();
        var person = SeedOrganizer();
        var page = await Service(shop).CreatePageAsync(new CreateWishPageDto { DisplayName = "Chez Awa", IsBusiness = true, Color = "#0E7C66" }, shop);
        Assert.Equal("#C8102E", (await Service(shop).UpdatePageAsync(new UpdateWishPageDto { Color = "#C8102E" }, shop)).Color);

        // Lien personnel : ni couleur, ni logo.
        var personal = await Service(person).CreatePageAsync(new CreateWishPageDto { DisplayName = "Paul", Color = "#0E7C66" }, person);
        Assert.Null(personal.Color);
        var root = Directory.CreateTempSubdirectory().FullName;
        try
        {
            var storage = new LocalUploadStorage(new UploadStorageTests.FakeEnv { WebRootPath = root, ContentRootPath = root }, NullLogger<LocalUploadStorage>.Instance);
            WishService WithUploads(Guid id) => new(Context(id), uploads: storage);
            static IFormFile File() => new FormFile(new MemoryStream([1, 2, 3]), 0, 3, "file", "logo.png");
            await Assert.ThrowsAsync<KeyNotFoundException>(() => WithUploads(person).UpdateLogoAsync(File(), ".png", person));

            var first = (await WithUploads(shop).UpdateLogoAsync(File(), ".png", shop)).LogoUrl!;
            var second = (await WithUploads(shop).UpdateLogoAsync(File(), ".png", shop)).LogoUrl!;
            Assert.False(System.IO.File.Exists(root + first));
            Assert.True(System.IO.File.Exists(root + second));
            var shown = (await Service().GetPublicAsync(page.Slug))!;
            Assert.True(shown.IsBusiness);
            Assert.Equal((second, "#C8102E"), (shown.LogoUrl, shown.Color));
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public async Task OwnerGreeting_IsShownToVisitors_FilteredAndRemovedWithItsPhoto()
    {
        var owner = SeedOrganizer();
        var page = await CreatePage(owner);
        Task<WishPageDto> Greet(WishService service, string? text) => service.UpdatePageAsync(new UpdateWishPageDto { Greeting = text }, owner);
        var root = Directory.CreateTempSubdirectory().FullName;
        try
        {
            var storage = new LocalUploadStorage(new UploadStorageTests.FakeEnv { WebRootPath = root, ContentRootPath = root }, NullLogger<LocalUploadStorage>.Instance);
            WishService WithUploads() => new(Context(owner), uploads: storage);
            var photo = (await WithUploads().UpdatePhotoAsync(new FormFile(new MemoryStream([1]), 0, 1, "file", "p.jpg"), ".jpg", owner)).GreetingPhotoUrl!;
            Assert.Null((await Service().GetPublicAsync(page.Slug))!.GreetingPhotoUrl); // pas encore de message

            await Assert.ThrowsAsync<InvalidOperationException>(() => Greet(WithUploads(), "Appelez-moi au 677 12 34 56"));
            await Greet(WithUploads(), "  Joyeux Noël à tous !  ");
            await Service(owner).UpdatePageAsync(new UpdateWishPageDto { EmailAlerts = false }, owner); // absent : inchangé
            var shown = (await Service().GetPublicAsync(page.Slug))!;
            Assert.Equal(("Joyeux Noël à tous !", photo), (shown.Greeting, shown.GreetingPhotoUrl));

            var cleared = await Greet(WithUploads(), "");
            Assert.Null(cleared.Greeting);
            Assert.Null(cleared.GreetingPhotoUrl);
            Assert.False(System.IO.File.Exists(root + photo));
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public async Task PrintOrder_TakesOnlyTheOwnersWishes()
    {
        var owner = SeedOrganizer();
        var other = SeedOrganizer();
        await CreatePage(other);
        await Service().CreatePublicAsync((await CreatePage(owner)).Slug, Wish());
        var dto = new CreateWishPrintOrderDto { Product = "album", WishIds = [(await Inbox(owner))[0].Id], Phone = "677123456", City = "Douala" };
        Assert.StartsWith("TBF-", (await Service(owner).OrderPrintAsync(dto, owner)).Number);
        await Assert.ThrowsAsync<InvalidOperationException>(() => Service(other).OrderPrintAsync(dto, other));
    }
}
