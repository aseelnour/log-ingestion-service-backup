export class RetentionService {
    async cleanupExpiredLogs(retentionDays = 30) {
        // سننفذ آلية DROP TABLE PARTITION هنا لاحقاً
    }
}
export const retentionService = new RetentionService();
//# sourceMappingURL=retention.service.js.map