import nodemailer from 'nodemailer';
import webpush from 'web-push';
import axios from 'axios';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { Notification, User } from '../models/index.js';

let ioInstance = null;
let mailTransporter = null;

export function setSocketIo(io) {
  ioInstance = io;
}

export function getSocketIo() {
  return ioInstance;
}

if (env.vapidPublicKey && env.vapidPrivateKey) {
  try {
    webpush.setVapidDetails(env.vapidSubject, env.vapidPublicKey, env.vapidPrivateKey);
  } catch (err) {
    logger.warn('WebPush VAPID initialization skipped', { error: err.message });
  }
}

function getTransporter() {
  if (mailTransporter) return mailTransporter;
  if (env.smtpHost && env.smtpUser && env.smtpPass) {
    mailTransporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: { user: env.smtpUser, pass: env.smtpPass }
    });
  }
  return mailTransporter;
}

export async function dispatchNotification({
  recipientUserId = null,
  recipientOrganisationId = null,
  recipientRole = null,
  eventType,
  severity = 'INFO',
  title,
  message,
  metadata = {},
  emailTo = null
}) {
  const channelsSent = ['IN_APP'];

  const notif = await Notification.create({
    recipientUserId,
    recipientOrganisationId,
    recipientRole,
    eventType,
    severity,
    title,
    message,
    metadata,
    channelsSent
  });

  if (ioInstance) {
    if (recipientUserId) {
      ioInstance.to(`user:${recipientUserId}`).emit('notification', notif);
    }
    if (recipientOrganisationId) {
      ioInstance.to(`org:${recipientOrganisationId}`).emit('notification', notif);
    }
    if (recipientRole) {
      ioInstance.to(`role:${recipientRole}`).emit('notification', notif);
    }
  }

  // Optional Email delivery
  try {
    const transporter = getTransporter();
    if (transporter && emailTo) {
      await transporter.sendMail({
        from: env.emailFrom,
        to: emailTo,
        subject: `[MEDVERIFY ${severity}] ${title}`,
        text: `${title}\n\n${message}\n\nEvent: ${eventType}`
      });
      channelsSent.push('EMAIL');
    }
  } catch (err) {
    logger.warn('Email dispatch skipped/failed', { error: err.message });
  }

  // Optional Web Push delivery
  if (recipientUserId && env.vapidPublicKey && env.vapidPrivateKey) {
    try {
      const user = await User.findById(recipientUserId).select('webPushSubscription').lean();
      if (user?.webPushSubscription) {
        await webpush.sendNotification(
          user.webPushSubscription,
          JSON.stringify({ title, body: message, eventType, severity })
        );
        channelsSent.push('WEB_PUSH');
      }
    } catch (err) {
      logger.warn('WebPush failed', { error: err.message });
    }
  }

  // Optional Twilio SMS for CRITICAL alerts
  if (
    severity === 'CRITICAL' &&
    env.twilioEnabled &&
    env.twilioAccountSid &&
    env.twilioAuthToken &&
    env.twilioFromNumber &&
    metadata.phoneTo
  ) {
    try {
      const auth = Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString('base64');
      const params = new URLSearchParams({
        To: metadata.phoneTo,
        From: env.twilioFromNumber,
        Body: `[MEDVERIFY] ${title}: ${message}`
      });
      await axios.post(
        `https://api.twilio.com/2010-04-01/Accounts/${env.twilioAccountSid}/Messages.json`,
        params,
        { headers: { Authorization: `Basic ${auth}` } }
      );
      channelsSent.push('SMS');
    } catch (err) {
      logger.warn('Twilio SMS alert failed', { error: err.message });
    }
  }

  // Optional Telegram Bot Alert
  if (env.telegramEnabled && env.telegramBotToken && env.telegramChatId) {
    try {
      await axios.post(`https://api.telegram.org/bot${env.telegramBotToken}/sendMessage`, {
        chat_id: env.telegramChatId,
        text: `*[MEDVERIFY ${severity}]* ${title}\n${message}`,
        parse_mode: 'Markdown'
      });
      channelsSent.push('TELEGRAM');
    } catch (err) {
      logger.warn('Telegram alert failed', { error: err.message });
    }
  }

  if (channelsSent.length > 1) {
    notif.channelsSent = channelsSent;
    await notif.save();
  }

  return notif;
}
