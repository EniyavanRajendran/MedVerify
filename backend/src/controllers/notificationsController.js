import { Notification } from '../models/index.js';

export async function listMyNotifications(req, res, next) {
  try {
    const conditions = [{ recipientUserId: req.user._id }, { recipientRole: req.user.role }];
    if (req.user.organisationId) {
      conditions.push({ recipientOrganisationId: req.user.organisationId });
    }
    const items = await Notification.find({ $or: conditions })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    const item = await Notification.findByIdAndUpdate(
      req.params.id,
      { isRead: true, readAt: new Date() },
      { new: true }
    );
    res.json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
}
