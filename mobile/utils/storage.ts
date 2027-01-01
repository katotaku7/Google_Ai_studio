import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SS } from '../types';

const KEY = 'insta360_itinerary_v1';

export async function loadSSList(): Promise<SS[]> {
  try {
    const json = await AsyncStorage.getItem(KEY);
    return json ? (JSON.parse(json) as SS[]) : [];
  } catch {
    return [];
  }
}

export async function saveSSList(list: SS[]): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(list));
}
