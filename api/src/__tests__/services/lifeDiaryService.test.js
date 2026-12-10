import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LifeDiaryService } from '../../services/lifeDiaryService.js';

const makeEntry = (overrides = {}) => ({
    id: 'entry-1',
    userId: 'user-1',
    images: [],
    addImage(image) { this.images.push(image); },
    toDTO() { return { id: this.id, userId: this.userId, entryDate: '2026-03-01', images: this.images }; },
    ...overrides,
});
const writtenPage = { entryDate: '2026-03-01', memories: 'A quiet night by the lake' };

describe('LifeDiaryService', () => {
    let repository;
    let cloudinaryService;
    let userRepository;
    let service;

    beforeEach(() => {
        repository = {
            create: async (data) => makeEntry({ userId: data.userId }),
            findByUserId: async () => [makeEntry()],
            findById: async () => makeEntry(),
            update: async () => makeEntry(),
            delete: async () => {},
            countByUserId: async () => 0,
            linkImage: async (entryId, photoUrl, photoPublicId, orderIndex) => ({ id: `img-${orderIndex}`, entryId, photoUrl, photoPublicId, orderIndex }),
            unlinkImage: async () => {},
            getImagesByEntryIds: async () => [],
        };
        cloudinaryService = {
            uploadImageFromBuffer: async () => ({ secure_url: 'https://cdn.example.com/photo.jpg', public_id: 'pub-1' }),
            deleteImage: async () => {},
        };
        userRepository = {
            getUserById: async () => ({ role: 'user', isPremium: () => false }),
        };
        service = new LifeDiaryService(repository, cloudinaryService, userRepository);
    });

    describe('createEntry()', () => {
        it('checks for new badges once the entry is created', async () => {
            const badgeService = { evaluateUserInBackground: vi.fn() };
            service = new LifeDiaryService(repository, cloudinaryService, userRepository, badgeService);

            await service.createEntry(writtenPage, [], 'user-1');

            expect(badgeService.evaluateUserInBackground).toHaveBeenCalledWith('user-1');
        });

        it('returns the entry already created with that client id, with its images, instead of inserting it again', async () => {
            let created = false;
            repository.create = async () => { created = true; return makeEntry(); };
            repository.findById = async () => makeEntry({ id: 'client-id-1', images: [] });
            repository.getImagesByEntryIds = async () => [{ id: 'img-1', entryId: 'client-id-1' }];
            repository.countByUserId = async () => 10;

            const result = await service.createEntry({ id: 'client-id-1', entryDate: '2026-03-01' }, [], 'user-1');

            expect(result.id).toBe('client-id-1');
            expect(result.images).toEqual([{ id: 'img-1', entryId: 'client-id-1' }]);
            expect(created).toBe(false);
        });

        it('creates the entry for the given user', async () => {
            const result = await service.createEntry(writtenPage, [], 'user-1');

            expect(result.userId).toBe('user-1');
        });

        it('throws a ForbiddenError tagged "lifeDiaryCap" once a free user already has 10 entries', async () => {
            repository.countByUserId = async () => 10;

            await expect(service.createEntry(writtenPage, [], 'user-1')).rejects.toMatchObject({
                statusCode: 403,
                field: 'lifeDiaryCap',
            });
        });

        it('lets a premium user past the free-tier cap', async () => {
            userRepository.getUserById = async () => ({ role: 'user', isPremium: () => true });
            repository.countByUserId = async () => 50;

            const result = await service.createEntry(writtenPage, [], 'user-1');

            expect(result.userId).toBe('user-1');
        });

        it('lets staff past the free-tier cap', async () => {
            userRepository.getUserById = async () => ({ role: 'admin', isPremium: () => false });
            repository.countByUserId = async () => 50;

            const result = await service.createEntry(writtenPage, [], 'user-1');

            expect(result.userId).toBe('user-1');
        });

        it('uploads and links every provided file to the new entry', async () => {
            const linked = [];
            repository.linkImage = async (entryId, photoUrl, photoPublicId, orderIndex) => {
                const image = { id: `img-${orderIndex}`, entryId, photoUrl, photoPublicId, orderIndex };
                linked.push(image);
                return image;
            };

            const result = await service.createEntry({ entryDate: '2026-03-01' }, [{ buffer: Buffer.from('a') }, { buffer: Buffer.from('b') }], 'user-1');

            expect(linked).toHaveLength(2);
            expect(result.images).toHaveLength(2);
        });

        // Regression: a page with only a place and a date was saved and earned the "First page" badge.
        it('does not save a page with nothing written and no photo, nor give it a badge', async () => {
            const badgeService = { evaluateUserInBackground: vi.fn() };
            const create = vi.fn();
            repository.create = create;
            service = new LifeDiaryService(repository, cloudinaryService, userRepository, badgeService);

            await expect(service.createEntry({ entryDate: '2026-03-01', bestMoment: '   ', memories: '' }, [], 'user-1'))
                .rejects.toMatchObject({ statusCode: 400, message: 'validation.diaryEntryEmpty' });
            expect(create).not.toHaveBeenCalled();
            expect(badgeService.evaluateUserInBackground).not.toHaveBeenCalled();
        });

        it('saves a page that only has a photo', async () => {
            const result = await service.createEntry({ entryDate: '2026-03-01' }, [{ buffer: Buffer.from('a') }], 'user-1');

            expect(result.images).toHaveLength(1);
        });
    });

    describe('createEntry() when a photo fails to upload', () => {
        // Regression: the entry stayed saved with the photos before the failure, so retrying the
        // create with the same id returned it as a success and the rest of the photos were lost.
        it('discards the half-made entry so the retry starts clean', async () => {
            const entry = makeEntry();
            repository.create = async () => entry;
            repository.delete = vi.fn(async () => {});
            const files = [{ buffer: Buffer.from('a') }, { buffer: Buffer.from('b') }];
            let uploads = 0;
            cloudinaryService.uploadImageFromBuffer = async () => {
                uploads += 1;
                if (uploads === 2) throw new Error('cloudinary down');
                return { secure_url: 'https://cdn.example.com/a.jpg', public_id: 'pub-a' };
            };
            cloudinaryService.deleteImage = vi.fn(async () => {});

            await expect(service.createEntry({ entryDate: '2026-03-01' }, files, 'user-1')).rejects.toThrow('cloudinary down');

            expect(repository.delete).toHaveBeenCalledWith('entry-1');
            expect(cloudinaryService.deleteImage).toHaveBeenCalledWith('pub-a');
        });

        // Regression-in-waiting: the photos were deleted before the row, so a row that could not be
        // deleted stayed pointing at files that were gone.
        it('keeps the photos when the half-made entry itself cannot be deleted', async () => {
            repository.create = async () => makeEntry();
            repository.delete = vi.fn(async () => { throw new Error('database down'); });
            repository.linkImage = async (entryId, url, publicId, order) => ({ id: 'img-1', photoUrl: url, photoPublicId: publicId, orderIndex: order });
            let uploads = 0;
            cloudinaryService.uploadImageFromBuffer = async () => {
                uploads += 1;
                if (uploads === 2) throw new Error('cloudinary down');
                return { secure_url: 'https://cdn.example.com/a.jpg', public_id: 'pub-a' };
            };
            cloudinaryService.deleteImage = vi.fn(async () => {});

            await expect(service.createEntry({ entryDate: '2026-03-01' }, [{ buffer: Buffer.from('a') }, { buffer: Buffer.from('b') }], 'user-1'))
                .rejects.toThrow('cloudinary down');

            expect(cloudinaryService.deleteImage).not.toHaveBeenCalled();
        });

        // Regression-in-waiting: a photo uploaded whose link could not be saved was never on the entry,
        // so nothing ever deleted it from Cloudinary.
        it('deletes a photo that was uploaded but could not be linked to the entry', async () => {
            repository.create = async () => makeEntry();
            repository.delete = vi.fn(async () => {});
            repository.linkImage = async () => { throw new Error('database down'); };
            cloudinaryService.uploadImageFromBuffer = async () => ({ secure_url: 'https://cdn.example.com/a.jpg', public_id: 'pub-a' });
            cloudinaryService.deleteImage = vi.fn(async () => {});

            await expect(service.createEntry({ entryDate: '2026-03-01' }, [{ buffer: Buffer.from('a') }], 'user-1')).rejects.toThrow('database down');

            expect(cloudinaryService.deleteImage).toHaveBeenCalledWith('pub-a');
        });
    });

    describe('getFreeTierUsage()', () => {
        it('reports how many entries a free user has used', async () => {
            repository.countByUserId = async () => 4;

            const usage = await service.getFreeTierUsage('user-1');

            expect(usage).toEqual({ limited: true, used: 4, limit: 10 });
        });

        it('reports an unlimited free tier for premium users, with no used count', async () => {
            userRepository.getUserById = async () => ({ role: 'user', isPremium: () => true });

            const usage = await service.getFreeTierUsage('user-1');

            expect(usage).toEqual({ limited: false, used: null, limit: 10 });
        });
    });

    describe('getEntriesPageByUser()', () => {
        it('returns the DTOs of the slice asked for, with how many entries there are in all', async () => {
            repository.countByUserId = async () => 75;
            const findByUserId = vi.fn(async () => [makeEntry()]);
            repository.findByUserId = findByUserId;

            const result = await service.getEntriesPageByUser('user-1', { limit: 30, offset: 30 });

            expect(findByUserId).toHaveBeenCalledWith('user-1', { limit: 30, offset: 30 });
            expect(result).toEqual({ entries: [{ id: 'entry-1', userId: 'user-1', entryDate: '2026-03-01', images: [] }], totalCount: 75 });
        });

        it('attaches each entry only the images that belong to it', async () => {
            repository.findByUserId = async () => [makeEntry({ id: 'entry-1' }), makeEntry({ id: 'entry-2' })];
            repository.getImagesByEntryIds = async () => ([
                { id: 'img-1', entryId: 'entry-1', photoUrl: 'https://cdn.example.com/1.jpg' },
                { id: 'img-2', entryId: 'entry-2', photoUrl: 'https://cdn.example.com/2.jpg' },
            ]);

            const { entries } = await service.getEntriesPageByUser('user-1', { limit: 30, offset: 0 });

            expect(entries.find(e => e.id === 'entry-1').images).toEqual([{ id: 'img-1', entryId: 'entry-1', photoUrl: 'https://cdn.example.com/1.jpg' }]);
            expect(entries.find(e => e.id === 'entry-2').images).toEqual([{ id: 'img-2', entryId: 'entry-2', photoUrl: 'https://cdn.example.com/2.jpg' }]);
        });

        it('asks for the images of the entries in the slice only, not of the whole diary', async () => {
            repository.findByUserId = async () => [makeEntry({ id: 'entry-31' })];
            const getImagesByEntryIds = vi.fn(async () => []);
            repository.getImagesByEntryIds = getImagesByEntryIds;

            await service.getEntriesPageByUser('user-1', { limit: 30, offset: 30 });

            expect(getImagesByEntryIds).toHaveBeenCalledWith(['entry-31']);
        });
    });

    describe('deleteEntry() when Cloudinary fails', () => {
        // Regression: a Cloudinary error aborted the delete, so the person could not remove their own entry.
        it('still deletes the entry', async () => {
            repository.getImagesByEntryIds = async () => [{ id: 'img-1', photoPublicId: 'pub-1' }];
            repository.delete = vi.fn(async () => {});
            cloudinaryService.deleteImage = async () => { throw new Error('cloudinary down'); };

            await expect(service.deleteEntry('entry-1', 'user-1')).resolves.toBeUndefined();

            expect(repository.delete).toHaveBeenCalledWith('entry-1');
        });
    });

    describe('updateEntry() when the entry was deleted meanwhile', () => {
        // Regression: the update came back empty and reading its images threw a TypeError (500).
        it('answers not found', async () => {
            repository.update = async () => null;

            await expect(service.updateEntry('entry-1', { entryDate: '2026-03-01' }, [], 'user-1')).rejects.toMatchObject({ statusCode: 404 });
        });
    });

    describe('updateEntry() / deleteEntry()', () => {
        it('throws NotFoundError when the entry does not exist', async () => {
            repository.findById = async () => null;

            await expect(service.updateEntry('missing', {}, [], 'user-1')).rejects.toThrow('Life diary entry not found');
            await expect(service.deleteEntry('missing', 'user-1')).rejects.toThrow('Life diary entry not found');
        });

        it('answers not found, as if it did not exist, when the entry belongs to a different user', async () => {
            repository.findById = async () => makeEntry({ userId: 'someone-else' });

            await expect(service.updateEntry('entry-1', {}, [], 'user-1')).rejects.toMatchObject({ statusCode: 404 });
            await expect(service.deleteEntry('entry-1', 'user-1')).rejects.toMatchObject({ statusCode: 404 });
        });

        it('updates the entry when the requester owns it', async () => {
            const result = await service.updateEntry('entry-1', { bestMoment: 'Sunrise over the lake' }, [], 'user-1');

            expect(result.id).toBe('entry-1');
        });

        it('deletes an image no longer in keepImageIds and unlinks it', async () => {
            repository.getImagesByEntryIds = async () => ([{ id: 'img-1', entryId: 'entry-1', photoUrl: 'x', photoPublicId: 'pub-1' }]);
            let deletedPublicId, unlinkedId;
            cloudinaryService.deleteImage = async (publicId) => { deletedPublicId = publicId; };
            repository.unlinkImage = async (entryId, imageId) => { unlinkedId = imageId; };

            await service.updateEntry('entry-1', { keepImageIds: [] }, [], 'user-1');

            expect(deletedPublicId).toBe('pub-1');
            expect(unlinkedId).toBe('img-1');
        });

        it('keeps an image whose id is in keepImageIds', async () => {
            repository.getImagesByEntryIds = async () => ([{ id: 'img-1', entryId: 'entry-1', photoUrl: 'x', photoPublicId: 'pub-1' }]);
            let unlinkCalled = false;
            repository.unlinkImage = async () => { unlinkCalled = true; };

            await service.updateEntry('entry-1', { keepImageIds: ['img-1'] }, [], 'user-1');

            expect(unlinkCalled).toBe(false);
        });

        it('leaves every image untouched when keepImageIds is not sent at all', async () => {
            repository.getImagesByEntryIds = async () => ([{ id: 'img-1', entryId: 'entry-1', photoUrl: 'x', photoPublicId: 'pub-1' }]);
            let unlinkCalled = false, deleteCalled = false;
            repository.unlinkImage = async () => { unlinkCalled = true; };
            cloudinaryService.deleteImage = async () => { deleteCalled = true; };

            await service.updateEntry('entry-1', { bestMoment: 'Updated text' }, [], 'user-1');

            expect(unlinkCalled).toBe(false);
            expect(deleteCalled).toBe(false);
        });

        it('deletes the entry when the requester owns it', async () => {
            let deletedId;
            repository.delete = async (id) => { deletedId = id; };

            await service.deleteEntry('entry-1', 'user-1');

            expect(deletedId).toBe('entry-1');
        });

        it('deletes every remaining image from cloudinary before deleting the entry', async () => {
            repository.getImagesByEntryIds = async () => ([
                { id: 'img-1', photoPublicId: 'pub-1' },
                { id: 'img-2', photoPublicId: 'pub-2' },
            ]);
            const deletedPublicIds = [];
            cloudinaryService.deleteImage = async (publicId) => { deletedPublicIds.push(publicId); };

            await service.deleteEntry('entry-1', 'user-1');

            expect(deletedPublicIds).toEqual(['pub-1', 'pub-2']);
        });
    });
});
