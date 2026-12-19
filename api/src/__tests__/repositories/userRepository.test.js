import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../db/clientPostgres.js', () => ({
    default: { query: vi.fn() },
}));

import db from '../../db/clientPostgres.js';
import { UserRepository } from '../../repositories/userRepository.js';

// Regression coverage: emails used to be compared case-sensitively, so a user who
// registered as "Jane@Example.com" couldn't log in or reset their password by typing
// "jane@example.com" (the natural way to type it back).
describe('UserRepository email case-insensitivity', () => {
    const repo = new UserRepository();

    beforeEach(() => {
        db.query.mockReset();
    });

    it('findByEmail compares case-insensitively and trims whitespace', async () => {
        db.query.mockResolvedValue({ rows: [] });

        await repo.findByEmail('  Jane@Example.com  ');

        expect(db.query.mock.calls[0][0]).toMatch(/LOWER\(email\) = LOWER\(\$1\)/);
        expect(db.query.mock.calls[0][1]).toEqual(['Jane@Example.com']);
    });

    it('save() stores the email lowercased and trimmed', async () => {
        db.query.mockResolvedValue({ rows: [{ id: 'u1', email: 'jane@example.com' }] });

        await repo.save({
            uuid: 'u1', username: 'jane', email: '  Jane@Example.com  ',
            password: 'hashed', location: null, avatarUrl: null, termsAcceptedAt: null,
        });

        const params = db.query.mock.calls[0][1];
        expect(params[2]).toBe('jane@example.com');
    });

    it('save() persists the signup country and user agent', async () => {
        db.query.mockResolvedValue({ rows: [{ id: 'u1' }] });

        await repo.save({
            uuid: 'u1', username: 'jane', email: 'jane@example.com', password: 'hashed',
            location: null, avatarUrl: null, termsAcceptedAt: null,
            signupCountryCode: 'US', signupUserAgent: 'Mozilla/5.0 (test)',
        });

        const [query, params] = db.query.mock.calls[0];
        expect(query).toMatch(/signup_country_code/);
        expect(query).toMatch(/signup_user_agent/);
        expect(params).toContain('US');
        expect(params).toContain('Mozilla/5.0 (test)');
    });
});

// Regression coverage: usernames used to be compared case-sensitively, so "Sandra" and
// "sandra" were treated as different usernames and both could be registered, even though
// they're indistinguishable to other users (e.g. in @mentions or profile URLs).
describe('UserRepository.findByName username case-insensitivity', () => {
    const repo = new UserRepository();

    beforeEach(() => {
        db.query.mockReset();
    });

    it('compares usernames case-insensitively', async () => {
        db.query.mockResolvedValue({ rows: [] });

        await repo.findByName('Sandra');

        expect(db.query.mock.calls[0][0]).toMatch(/LOWER\(username\) = LOWER\(\$1\)/);
        expect(db.query.mock.calls[0][1]).toEqual(['Sandra']);
    });
});

// Regression coverage: findSuggested used to return users the caller already follows,
// so the onboarding "people to follow" screen showed them as not-followed and clicking
// "Follow" on them failed with a 409 ConflictError from FollowService.
describe('UserRepository.findSuggested excludes already-followed users', () => {
    const repo = new UserRepository();

    beforeEach(() => {
        db.query.mockReset();
    });

    it('filters out users already followed by the requester', async () => {
        db.query.mockResolvedValue({ rows: [] });

        await repo.findSuggested('current-user-id');

        const query = db.query.mock.calls[0][0];
        expect(query).toMatch(/NOT EXISTS/);
        expect(query).toMatch(/FROM user_followers/);
        expect(query).toMatch(/follower_id = \$1 AND followed_id = users\.id/);
        expect(db.query.mock.calls[0][1]).toEqual(['current-user-id']);
    });

    // Regression: someone with only private trips was suggested, with nothing to see on their profile.
    it('only suggests people with a public trip, and ranks them by those trips', async () => {
        db.query.mockResolvedValue({ rows: [] });

        await repo.findSuggested('current-user-id');

        const query = db.query.mock.calls[0][0];
        expect(query).toMatch(/EXISTS \(SELECT 1 FROM itineraries WHERE user_id = users\.id AND is_public = true\)/);
        expect(query).toMatch(/ORDER BY \(SELECT COUNT\(\*\) FROM itineraries WHERE user_id = users\.id AND is_public = true\) DESC/);
    });
});

describe('UserRepository.findAllForSitemap()', () => {
    const repo = new UserRepository();

    beforeEach(() => {
        db.query.mockReset();
    });

    it('excludes test users and users with no public itinerary, mapping rows to plain {id, updatedAt} entries', async () => {
        db.query.mockResolvedValue({
            rows: [{ id: 'user-1', updated_at: '2026-01-01T00:00:00.000Z' }],
        });

        const entries = await repo.findAllForSitemap();

        const query = db.query.mock.calls[0][0];
        expect(query).toMatch(/role != 'test'/);
        expect(query).toMatch(/EXISTS/);
        expect(query).toMatch(/itineraries\.is_public = true/);
        expect(entries).toEqual([{ id: 'user-1', updatedAt: '2026-01-01T00:00:00.000Z' }]);
    });
});

describe('UserRepository.updateRole()', () => {
    const repo = new UserRepository();

    beforeEach(() => {
        db.query.mockReset();
    });

    it('updates the role and returns the updated user', async () => {
        db.query.mockResolvedValue({ rows: [{ id: 'user-1', username: 'jane', role: 'admin' }] });

        const user = await repo.updateRole('user-1', 'admin');

        expect(db.query.mock.calls[0][1]).toEqual(['admin', 'user-1']);
        expect(user.role).toBe('admin');
    });

    it('returns null when the user does not exist', async () => {
        db.query.mockResolvedValue({ rows: [] });

        const user = await repo.updateRole('missing', 'admin');

        expect(user).toBeNull();
    });
});

describe('UserRepository.updatePremiumUntil()', () => {
    const repo = new UserRepository();

    beforeEach(() => {
        db.query.mockReset();
    });

    it('updates premium_until and returns the updated user', async () => {
        const premiumUntil = new Date('2030-01-01');
        db.query.mockResolvedValue({ rows: [{ id: 'user-1', username: 'jane', premium_until: premiumUntil }] });

        const user = await repo.updatePremiumUntil('user-1', premiumUntil);

        expect(db.query.mock.calls[0][1]).toEqual([premiumUntil, 'user-1']);
        expect(user.premiumUntil).toEqual(premiumUntil);
    });

    it('accepts null to revoke premium access', async () => {
        db.query.mockResolvedValue({ rows: [{ id: 'user-1', username: 'jane', premium_until: null }] });

        await repo.updatePremiumUntil('user-1', null);

        expect(db.query.mock.calls[0][1]).toEqual([null, 'user-1']);
    });

    it('returns null when the user does not exist', async () => {
        db.query.mockResolvedValue({ rows: [] });

        const user = await repo.updatePremiumUntil('missing', new Date());

        expect(user).toBeNull();
    });
});

describe('UserRepository.findByRole()', () => {
    const repo = new UserRepository();

    beforeEach(() => {
        db.query.mockReset();
    });

    it('queries users filtered by the given role', async () => {
        db.query.mockResolvedValue({ rows: [{ id: 'admin-1', username: 'root', role: 'superadmin' }] });

        const users = await repo.findByRole('superadmin');

        expect(db.query.mock.calls[0][0]).toMatch(/WHERE role = \$1/);
        expect(db.query.mock.calls[0][1]).toEqual(['superadmin']);
        expect(users).toHaveLength(1);
        expect(users[0].role).toBe('superadmin');
    });
});

// Regression: "%" typed in the Community search matched every member.
describe('UserRepository.findByFilters() search', () => {
    const repo = new UserRepository();

    it('searches for "%" and "_" as the characters typed, not as wildcards', async () => {
        db.query.mockReset();
        db.query.mockResolvedValue({ rows: [{ count: '0' }] });

        await repo.findByFilters({ searchName: '%_' });

        expect(db.query.mock.calls[0][1][0]).toBe('%\\%\\_%');
    });
});

describe('UserRepository.findByFilters() sort options', () => {
    const repo = new UserRepository();

    beforeEach(() => {
        db.query.mockReset();
    });

    it('orders by created_at DESC for the "newest" sort', async () => {
        db.query.mockImplementation((query) =>
            query.includes('ORDER BY') ? { rows: [] } : { rows: [{ count: '0' }] }
        );

        await repo.findByFilters({ searchName: '', sortBy: 'newest' });

        const listQuery = db.query.mock.calls.find(([q]) => q.includes('ORDER BY'))[0];
        expect(listQuery).toMatch(/ORDER BY created_at DESC/);
    });

    // Regression: the admin users list used to fire one extra query per row
    // to count each user's itineraries; it's now computed in this one query.
    it('computes each user\'s itinerary count in the same query, as total_itineraries', async () => {
        db.query.mockImplementation((query) =>
            query.includes('ORDER BY') ? { rows: [] } : { rows: [{ count: '0' }] }
        );

        await repo.findByFilters({ searchName: '' });

        const listQuery = db.query.mock.calls.find(([q]) => q.includes('ORDER BY'))[0];
        expect(listQuery).toMatch(/AS total_itineraries/);
    });
});

// Regression: Community showed "2 trips" for someone whose profile showed one, because the count included their private trip.
describe('UserRepository.findByFilters() trip counts', () => {
    const repo = new UserRepository();
    const listQueryOf = () => db.query.mock.calls.find(([q]) => q.includes('ORDER BY'))[0];

    beforeEach(() => {
        db.query.mockReset();
        db.query.mockImplementation((query) =>
            query.includes('ORDER BY') ? { rows: [] } : { rows: [{ count: '0' }] }
        );
    });

    it('counts only public trips, in the number and in the ordering, when asked to', async () => {
        await repo.findByFilters({ searchName: '', sortBy: 'itineraries', publicTripsOnly: true });

        expect(listQueryOf()).toMatch(/AS total_itineraries/);
        expect(listQueryOf().match(/itineraries\.is_public = true/g)).toHaveLength(2);
    });

    it('counts every trip by default, as the staff list needs', async () => {
        await repo.findByFilters({ searchName: '', sortBy: 'itineraries' });

        expect(listQueryOf()).not.toMatch(/is_public/);
    });

    it('leaves out, in the list and in its total, the people without a public trip when asked to', async () => {
        await repo.findByFilters({ searchName: '', publicTripsOnly: true, onlyWithPublicTrips: true });

        const countQuery = db.query.mock.calls.find(([q]) => q.includes('SELECT COUNT(*) FROM users'))[0];
        const withPublicTrip = 'EXISTS (SELECT 1 FROM itineraries WHERE itineraries.user_id = users.id AND itineraries.is_public = true)';
        expect(listQueryOf()).toContain(withPublicTrip);
        expect(countQuery).toContain(withPublicTrip);
    });

    it('keeps the people without trips by default', async () => {
        await repo.findByFilters({ searchName: '' });

        expect(listQueryOf()).not.toMatch(/EXISTS/);
    });
});

describe('UserRepository.findByFilters() role and premium filters', () => {
    const repo = new UserRepository();

    beforeEach(() => {
        db.query.mockReset();
        db.query.mockImplementation((query) =>
            query.includes('ORDER BY') ? { rows: [] } : { rows: [{ count: '0' }] }
        );
    });

    it('filters by role when a valid role is given', async () => {
        await repo.findByFilters({ searchName: '', role: 'admin' });

        const [listQuery, listParams] = db.query.mock.calls.find(([q]) => q.includes('ORDER BY'));
        expect(listQuery).toMatch(/role = \$2/);
        expect(listParams).toContain('admin');
    });

    it('ignores an unrecognized role value', async () => {
        await repo.findByFilters({ searchName: '', role: 'not-a-role' });

        const [listQuery] = db.query.mock.calls.find(([q]) => q.includes('ORDER BY'));
        expect(listQuery).not.toMatch(/role = \$/);
    });

    it('filters premium users with premium_until in the future', async () => {
        await repo.findByFilters({ searchName: '', isPremium: true });

        const [listQuery] = db.query.mock.calls.find(([q]) => q.includes('ORDER BY'));
        expect(listQuery).toMatch(/premium_until > NOW\(\)/);
    });

    it('filters free users with premium_until null or in the past', async () => {
        await repo.findByFilters({ searchName: '', isPremium: false });

        const [listQuery] = db.query.mock.calls.find(([q]) => q.includes('ORDER BY'));
        expect(listQuery).toMatch(/premium_until IS NULL OR premium_until <= NOW\(\)/);
    });

    it('applies the same WHERE clause to the count query', async () => {
        await repo.findByFilters({ searchName: '', role: 'admin', isPremium: true });

        const [countQuery, countParams] = db.query.mock.calls.find(([q]) => !q.includes('ORDER BY'));
        expect(countQuery).toMatch(/role = \$2/);
        expect(countQuery).toMatch(/premium_until > NOW\(\)/);
        expect(countParams).toContain('admin');
    });
});

describe('UserRepository.getFeaturedUsers()', () => {
    const repo = new UserRepository();

    beforeEach(() => {
        db.query.mockReset();
        db.query.mockResolvedValue({ rows: [] });
    });

    // Regression: "People you may like" offered people the viewer already
    // followed, and the viewer themselves.
    it('leaves out the viewer and who they follow when signed in', async () => {
        await repo.getFeaturedUsers('viewer-1');

        const [query, params] = db.query.mock.calls[0];
        expect(query).toMatch(/users\.id != \$1/);
        expect(query).toMatch(/NOT EXISTS \(\s*SELECT 1 FROM user_followers\s*WHERE follower_id = \$1 AND followed_id = users\.id/);
        expect(params[0]).toBe('viewer-1');
    });

    it('asks for no viewer when signed out', async () => {
        await repo.getFeaturedUsers();

        expect(db.query.mock.calls[0][1][0]).toBeNull();
    });

    // Regression: the home page featured someone whose only trips were private, like Community did before.
    it('only features people with a public trip', async () => {
        await repo.getFeaturedUsers();

        expect(db.query.mock.calls[0][0]).toMatch(
            /EXISTS \(\s*SELECT 1 FROM itineraries WHERE itineraries\.user_id = users\.id AND itineraries\.is_public = true\s*\)/,
        );
    });
});

describe('UserRepository invite codes after a change of username', () => {
    const repo = new UserRepository();

    beforeEach(() => {
        db.query.mockReset();
        db.query.mockResolvedValue({ rows: [], rowCount: 0 });
    });

    it('finds the owner of an earlier code only while it is still reserved', async () => {
        await repo.findByReferralCode('ana');

        const [query, params] = db.query.mock.calls[0];
        expect(query).toMatch(/FROM referral_code_history/);
        expect(query).toMatch(/retired_at > NOW\(\) - \$2::interval/);
        expect(params).toEqual(['ana', '1 year']);
    });

    it("counts someone else's current and reserved codes as taken, not one's own", async () => {
        await repo.isReferralCodeTakenByOther('ana', 'user-1');

        const [query, params] = db.query.mock.calls[0];
        expect(query).toMatch(/referral_code = \$1 AND id IS DISTINCT FROM \$2/);
        expect(query).toMatch(/user_id IS DISTINCT FROM \$2/);
        expect(params).toEqual(['ana', 'user-1', '1 year']);
    });

    it('keeps the old code in the history and takes back one of its own', async () => {
        await repo.changeReferralCode('user-1', 'ana_vanlife');

        const [query, params] = db.query.mock.calls[0];
        expect(query).toMatch(/INSERT INTO referral_code_history/);
        expect(query).toMatch(/DELETE FROM referral_code_history WHERE code = \$2 AND user_id = \$1/);
        expect(query).toMatch(/UPDATE users SET referral_code = \$2 WHERE id = \$1/);
        expect(params).toEqual(['user-1', 'ana_vanlife', '1 year']);
    });

    it('frees the earlier codes whose year is over', async () => {
        db.query.mockResolvedValue({ rows: [], rowCount: 3 });

        await expect(repo.purgeRetiredReferralCodes()).resolves.toBe(3);
        expect(db.query.mock.calls[0][0]).toMatch(/DELETE FROM referral_code_history WHERE retired_at <= NOW\(\) - \$1::interval/);
    });
});

describe('UserRepository.updateUser()', () => {
    const repo = new UserRepository();

    beforeEach(() => {
        db.query.mockReset();
        db.query.mockResolvedValue({ rows: [{ id: 'user-1', username: 'jane' }] });
    });

    // The 30-day limit counts from the last real change of name.
    it('moves the change date only when the name itself changes', async () => {
        await repo.updateUser('user-1', { username: 'jane', name: null, avatarUrl: null, location: null, bio: null, about: null, updatedAt: new Date() });

        expect(db.query.mock.calls[0][0]).toMatch(/username_changed_at = CASE WHEN LOWER\(users\.username\) <> LOWER\(\$1::text\) THEN NOW\(\) ELSE users\.username_changed_at END/);
    });

    // Regression: saving a profile failed on Postgres 17 with "inconsistent types deduced for parameter $1",
    // as the name was a varchar in the assignment and a text in LOWER().
    it('gives the name one type wherever the query uses it', async () => {
        await repo.updateUser('user-1', { username: 'jane', name: null, avatarUrl: null, location: null, bio: null, about: null, updatedAt: new Date() });

        const usesOfName = db.query.mock.calls[0][0].match(/\$1(?!\d)(::\w+)?/g);
        expect(usesOfName.length).toBeGreaterThan(1);
        expect(new Set(usesOfName).size).toBe(1);
    });
});

describe('UserRepository.getUsersByIds()', () => {
    const repo = new UserRepository();

    beforeEach(() => {
        db.query.mockReset();
    });

    it('reads all the users in one query', async () => {
        db.query.mockResolvedValue({ rows: [] });

        await repo.getUsersByIds(['user-1', 'user-2']);

        expect(db.query).toHaveBeenCalledTimes(1);
        expect(db.query.mock.calls[0][0]).toMatch(/id = ANY\(\$1::uuid\[\]\)/);
        expect(db.query.mock.calls[0][1]).toEqual([['user-1', 'user-2']]);
    });

    it('does not read the password hash or any column a card does not show', async () => {
        db.query.mockResolvedValue({ rows: [] });

        await repo.getUsersByIds(['user-1']);

        const [query] = db.query.mock.calls[0];
        expect(query).not.toMatch(/\*/);
        expect(query).not.toMatch(/password/);
    });

    it('does not query when there is nobody to look up', async () => {
        expect(await repo.getUsersByIds([])).toEqual([]);
        expect(db.query).not.toHaveBeenCalled();
    });
});

// Regression: a sortBy typed in the address as "constructor" found Object on the prototype and
// put "function Object() ..." in ORDER BY, which Postgres refused as a 500.
describe('UserRepository.findByFilters sort order', () => {
    const repo = new UserRepository();

    beforeEach(() => {
        db.query.mockReset();
        db.query.mockResolvedValue({ rows: [{ count: '0' }] });
    });

    it.each(['constructor', 'toString', '__proto__'])('sorts by username when sortBy is "%s", a name of the prototype', async (sortBy) => {
        await repo.findByFilters({ searchName: 'ana', sortBy });

        expect(db.query.mock.calls[0][0]).toMatch(/ORDER BY username ASC/);
    });

    it('sorts by the newest when asked', async () => {
        await repo.findByFilters({ searchName: 'ana', sortBy: 'newest' });

        expect(db.query.mock.calls[0][0]).toMatch(/ORDER BY created_at DESC/);
    });
});
