import { Book } from '../models/Book.js';

export function registerStatsRoute(app) {
  app.get('/api/stats', async (req, res, next) => {
    try {
      const [total, read, ratingAgg, genreAgg] = await Promise.all([
        Book.countDocuments(),
        Book.countDocuments({ read: true }),
        Book.aggregate([
          { $match: { rating: { $ne: null } } },
          { $group: { _id: null, average: { $avg: '$rating' } } },
        ]),
        Book.aggregate([{ $group: { _id: '$genre', count: { $sum: 1 } } }]),
      ]);

      const averageRating =
        ratingAgg.length === 0 ? null : Math.round(ratingAgg[0].average * 100) / 100;
      const byGenre = {};
      for (const item of genreAgg) {
        if (item.count > 0) {
          byGenre[item._id] = item.count;
        }
      }

      res.json({
        total,
        read,
        unread: total - read,
        averageRating,
        byGenre,
      });
    } catch (error) {
      next(error);
    }
  });
}
