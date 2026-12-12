const NO_LEVELS = Object.freeze({ water: null, gas: null, battery: null, updatedAt: null });

export class VanLevelsService {
    constructor(vanLevelsRepository) {
        this.vanLevelsRepository = vanLevelsRepository;
    }

    // Unknown until the person says it: null, never a made-up zero.
    async getLevels(userId) {
        const levels = await this.vanLevelsRepository.findByUserId(userId);
        return levels ? levels.toDTO() : { ...NO_LEVELS };
    }

    async updateLevels(userId, changes) {
        const levels = await this.vanLevelsRepository.save(userId, changes);
        return levels.toDTO();
    }
}
