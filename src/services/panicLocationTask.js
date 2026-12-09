import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';

import { firestore } from '../../services/firebaseConfig';

export const PANIC_LOCATION_TASK = 'panic-live-location-updates';
const SESSION_KEY = '@panic-live-location/session';
const TRACKING_DURATION_MS = 4 * 60 * 60 * 1000;

if (!TaskManager.isTaskDefined(PANIC_LOCATION_TASK)) {
  TaskManager.defineTask(PANIC_LOCATION_TASK, async ({ data, error }) => {
    if (error) {
      console.error('Falha na tarefa de localização do alerta:', error);
      return;
    }

    try {
      const rawSession = await AsyncStorage.getItem(SESSION_KEY);
      if (!rawSession) return;
      const session = JSON.parse(rawSession);

      if (Date.now() >= session.expiresAt) {
        await updateDoc(doc(firestore, 'panic-alerts', session.alertId), {
          trackingStatus: 'completed',
          trackingEndedAt: serverTimestamp(),
        });
        await AsyncStorage.removeItem(SESSION_KEY);
        if (await Location.hasStartedLocationUpdatesAsync(PANIC_LOCATION_TASK)) {
          await Location.stopLocationUpdatesAsync(PANIC_LOCATION_TASK);
        }
        return;
      }

      const locations = data?.locations || [];
      const latest = locations[locations.length - 1];
      if (!latest?.coords || !session.alertId) return;

      await updateDoc(doc(firestore, 'panic-alerts', session.alertId), {
        lat: latest.coords.latitude,
        lng: latest.coords.longitude,
        accuracy: latest.coords.accuracy ?? null,
        locationUpdatedAt: serverTimestamp(),
        trackingStatus: 'active',
      });
    } catch (taskError) {
      console.error('Não foi possível publicar a localização do alerta:', taskError);
    }
  });
}

export async function startPanicLocationTracking(alertId, expiresAt = Date.now() + TRACKING_DURATION_MS) {
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify({ alertId, expiresAt }));

  try {
    if (await Location.hasStartedLocationUpdatesAsync(PANIC_LOCATION_TASK)) {
      await Location.stopLocationUpdatesAsync(PANIC_LOCATION_TASK);
    }

    await Location.startLocationUpdatesAsync(PANIC_LOCATION_TASK, {
      accuracy: Location.Accuracy.High,
      timeInterval: 5000,
      distanceInterval: 0,
      deferredUpdatesInterval: 0,
      deferredUpdatesDistance: 0,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: 'Alerta de pânico ativo',
        notificationBody: 'Sua localização está sendo compartilhada com seu contato de confiança.',
        notificationColor: '#b91c1c',
        killServiceOnDestroy: false,
      },
    });
  } catch (error) {
    await AsyncStorage.removeItem(SESSION_KEY);
    throw error;
  }
}

export async function stopPanicLocationTracking(alertId) {
  const rawSession = await AsyncStorage.getItem(SESSION_KEY);
  if (!rawSession) return;
  const session = JSON.parse(rawSession);
  if (alertId && session.alertId !== alertId) return;

  if (await Location.hasStartedLocationUpdatesAsync(PANIC_LOCATION_TASK)) {
    await Location.stopLocationUpdatesAsync(PANIC_LOCATION_TASK);
  }
  await AsyncStorage.removeItem(SESSION_KEY);
  try {
    await updateDoc(doc(firestore, 'panic-alerts', session.alertId), {
      trackingStatus: 'consent_revoked',
      trackingEndedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Não foi possível atualizar o status do rastreamento encerrado:', error.message);
  }
}
