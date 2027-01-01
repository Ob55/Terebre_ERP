// What a patient can choose when booking. The fee is the price of product SRV-CONSULT.
export const FEE_SKU = 'SRV-CONSULT'
export const CONSULTANTS = [
  { key: 'dr-githae', name: 'Dr Githae', title: 'Herbal Medicine Specialist' },
  { key: 'nutritionist', name: 'Nutritionist', title: 'Diet & Wellness Consultant' },
] as const
export const MODES = [
  { key: 'in_person_nyeri', label: 'In person (Nyeri)', sub: 'Visit SAMTECH in Nyeri' },
  { key: 'in_person_nairobi', label: 'In person (Nairobi)', sub: 'At Sharp Center, Muthaiga' },
  { key: 'phone', label: 'Phone call', sub: '15–30 minute consultation' },
  { key: 'video', label: 'Video call', sub: 'Google Meet or WhatsApp' },
] as const
export const TIMES = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00'] as const
