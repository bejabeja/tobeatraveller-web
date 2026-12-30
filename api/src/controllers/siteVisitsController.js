export class SiteVisitsController {
    constructor(siteVisitsService) {
        this.siteVisitsService = siteVisitsService;
    }

    async getReport(req, res, next) {
        try {
            res.status(200).json(await this.siteVisitsService.getReport());
        } catch (error) {
            next(error);
        }
    }
}
