export class VanLevels {
    constructor({ userId, water, gas, battery, updatedAt }) {
        this.userId = userId;
        this.water = water;
        this.gas = gas;
        this.battery = battery;
        this.updatedAt = updatedAt;
    }

    static fromDb(row) {
        return new VanLevels({
            userId: row.user_id,
            water: row.water_percent,
            gas: row.gas_percent,
            battery: row.battery_percent,
            updatedAt: row.updated_at,
        });
    }

    toDTO() {
        return { water: this.water, gas: this.gas, battery: this.battery, updatedAt: this.updatedAt };
    }
}
