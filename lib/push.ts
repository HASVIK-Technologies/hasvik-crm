import { initializeApp, getApps } from 'firebase/app';
import {
    getMessaging,
    getToken,
    deleteToken,
    isSupported,
} from 'firebase/messaging';
import { apiClient } from '@/lib/api/api-client';

export async function messagingInstance() {
    if (!(await isSupported())) {
        throw new Error('Push is not supported');
    }

    const app =
        getApps()[0] ??
        initializeApp({
            apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
            projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
            messagingSenderId:
                process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
            appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
        });

    return getMessaging(app);
}

export async function enablePush() {
    if (typeof Notification === 'undefined') {
        throw new Error('Push unsupported');
    }

    if ((await Notification.requestPermission()) !== 'granted') {
        throw new Error('Notification permission denied');
    }

    const messaging = await messagingInstance();

    const sw = await navigator.serviceWorker.register(
        '/firebase-messaging-sw.js?' +
            new URLSearchParams({
                apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? '',
                projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? '',
                messagingSenderId:
                    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
                appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? '',
            }),
    );

    const token = await getToken(messaging, {
        vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
        serviceWorkerRegistration: sw,
    });

    let deviceId = localStorage.getItem('hasvik-push-device');

    if (!deviceId) {
        deviceId = crypto.randomUUID();

        localStorage.setItem('hasvik-push-device', deviceId);
    }

    console.log("token==", token);

    console.log("deviceId==", deviceId);
    await apiClient.post('/notifications/devices', {
        token,
        deviceId,
    });
}

export async function disablePush() {
    const deviceId = localStorage.getItem('hasvik-push-device');

    try {
        if (deviceId) {
            await apiClient.post('/notifications/devices/remove', {
                deviceId,
            });
        }
    } finally {
        if (deviceId) {
            try {
                await deleteToken(await messagingInstance());
            } catch {}

            localStorage.removeItem('hasvik-push-device');
        }
    }
}