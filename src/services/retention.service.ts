export class RetentionService {
  async cleanupExpiredLogs(retentionDays: number = 30): Promise<void> {
    // سننفذ آلية DROP TABLE PARTITION هنا لاحقاً
  }
}

export const retentionService = new RetentionService();
