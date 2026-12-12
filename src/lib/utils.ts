import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { humanizeCitySlug } from '@/lib/location'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function normalizeCityName(city: string) {
  return humanizeCitySlug(city)
}
