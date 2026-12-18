import { Book } from '../models/Book.js';

export function registerStatsRoute(app) {
  app.get('/api/stats', async (req, res, next) => {
    try {
      const owner = req.user._id;
      const [total, read, ratingAgg, genreAgg] = await Promise.all([
        Book.countDocuments({ owner }),
        Book.countDocuments({ owner, read: true }),
        Book.aggregate([
          { $match: { owner, rating: { $ne: null } } },
          { $group: { _id: null, average: { $avg: '$rating' } } },
        ]),
        Book.aggregate([
          { $match: { owner } },
          { $group: { _id: '$genre', count: { $sum: 1 } } },
        ]),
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
