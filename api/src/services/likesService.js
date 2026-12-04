import { assertNotBlockedWith } from "../utils/blockAccess.js";
import { assertItineraryVisible } from "../utils/itineraryAccess.js";

export class LikesService {
    constructor(likesRepository, notificationsService = null, itineraryRepository = null, blocksRepository = null) {
        this.likesRepository = likesRepository;
        this.notificationsService = notificationsService;
        this.itineraryRepository = itineraryRepository;
        this.blocksRepository = blocksRepository;
    }

    async toggleLike(itineraryId, userId) {
        const itinerary = await this.itineraryRepository?.findById(itineraryId);
        assertItineraryVisible(itinerary, userId);
        await assertNotBlockedWith(this.blocksRepository, userId, itinerary.userId, "Itinerary not found");

        const liked = await this.likesRepository.isLiked(itineraryId, userId);
        if (liked) {
            await this.likesRepository.removeLike(itineraryId, userId);
        } else {
            await this.likesRepository.addLike(itineraryId, userId);

            if (itinerary?.userId && itinerary.userId !== userId) {
                this.notificationsService?.createNotification({
                    userId: itinerary.userId, actorId: userId, type: 'like', itineraryId
                }).catch(() => {});
            }
        }
        const likesCount = await this.likesRepository.getLikesCount(itineraryId);
        return { isLiked: !liked, likesCount };
    }

    async isLiked(itineraryId, userId) {
        const itinerary = await this.itineraryRepository?.findById(itineraryId);
        assertItineraryVisible(itinerary, userId);
        await assertNotBlockedWith(this.blocksRepository, userId, itinerary.userId, "Itinerary not found");

        const [isLiked, likesCount] = await Promise.all([
            this.likesRepository.isLiked(itineraryId, userId),
            this.likesRepository.getLikesCount(itineraryId),
        ]);
        return { isLiked, likesCount };
    }
}
