export class LimitPressureController {
    constructor(limitPressureService) {
        this.limitPressureService = limitPressureService;
    }

    async getReport(req, res, next) {
        try {
            res.status(200).json(await this.limitPressureService.getReport());
        } catch (error) {
            next(error);
        }
    }
}
