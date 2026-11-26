import type { Mission } from './types'

export interface Lesson {
  art: string
  description: string
  question: string
  choices: string[]
  answer: number
  hint: string
}

export interface RouteBrief {
  title: string
  story: string
  skill: string
  reward: number
  activity: string
  lessons: Lesson[]
}

const svg = (drawing: string) => '<svg aria-hidden="true" viewBox="0 0 128 104">' + drawing + '</svg>'
const red = '#d93835'
const white = '#fff8e8'
const dark = '#203741'

const stop = svg(`<path fill="${red}" stroke="${white}" stroke-width="3" d="M47 5h34l28 28v37L81 98H47L19 70V33Z"/><text x="64" y="64" text-anchor="middle" fill="white" font-family="Arial,sans-serif" font-size="31" font-weight="900">STOP</text>`)
const noEntry = svg(`<circle cx="64" cy="52" r="46" fill="${red}" stroke="${white}" stroke-width="3"/><rect x="32" y="43" width="64" height="18" fill="white" rx="1"/>`)
const speed = svg(`<circle cx="64" cy="52" r="43" fill="${white}" stroke="${red}" stroke-width="8"/><text x="64" y="68" text-anchor="middle" fill="${dark}" font-family="Arial,sans-serif" font-size="48" font-weight="bold">40</text>`)
const crossing = svg(`<path d="M62 9q2-4 4 0l48 82q2 4-3 4H17q-5 0-3-4Z" fill="${white}" stroke="${red}" stroke-width="7" stroke-linejoin="round"/><g fill="${dark}"><circle cx="67" cy="40" r="5"/><path d="m62 47 7-2 5 10 9 4-2 4-12-5-3-5-3 11 11 14-5 3-12-15-7 13-6-2 11-20 2-7-5 4-4 7-4-3 5-9Z"/><path d="m40 82 5-4h7l-4 4zm12 0 4-4h6l-3 4zm13 0 2-4h7l-1 4zm13 0v-4h7l3 4z"/></g>`)

function officer(gesture: 'stop' | 'proceed' | 'lane') {
  const arms = {
    stop: '<path d="M51 54 36 48 34 27M77 55l8 23"/><path stroke="#f4ac82" d="m34 27-1-9"/>',
    proceed: '<path d="M51 54 41 73M77 55l15-16-12-11"/><path stroke="#f4ac82" d="m80 28-5-6"/><path stroke="#ffd169" stroke-width="3" fill="none" d="M105 29q-3-13-16-15m1-4-5 4 5 5"/>',
    lane: '<path d="M51 54 24 54 13 53M77 55l7 21"/><path stroke="#f4ac82" d="M13 53H6"/><path stroke="#ffd169" stroke-width="3" d="M38 39H10m6-5-6 5 6 5"/>'
  }
  return svg(`<g stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="#e1c398">${arms[gesture]}</g><path fill="#e1c398" d="m51 48 26 1 5 36H46Z"/><path fill="#374650" d="M47 79h34v8H47zm1 8h13v17H48zm18 0h13v17H66z"/><circle cx="64" cy="32" r="13" fill="#e6a078"/><path fill="#faf1d4" d="m47 26 2-10 29-1 3 11Z"/><path fill="#263941" d="M48 25h33v4H47Z"/><path stroke="#73543c" stroke-width="4" d="m53 50 19 28"/>`)
}

const rain = svg('<g stroke="#a9d9df" stroke-width="3" stroke-linecap="round"><path d="m19 13-5 10m29-14-5 10m28-9-5 10m32-12-5 10m25 2-5 10"/></g><path d="M8 79q20-14 41-2t40-1 31 2v12H8Z" fill="#6fb4c1"/><path d="M14 87q17-8 35-1t30 0 34-1" fill="none" stroke="#add9d9" stroke-width="3"/><path d="m68 28 14 29H54Z" fill="#f6c267" stroke="#253e48" stroke-width="2"/><path d="M68 37v8m0 3v2" stroke="#253e48" stroke-width="3"/></svg>'.replace('</svg>', ''))
const lamp = svg('<path d="M65 30q31 2 31 24T65 78Z" fill="#f9cf74"/><path stroke="#f9cf74" stroke-width="4" stroke-linecap="round" d="m52 32-31 8m31 5-31 8m31 5-31 8m31 5-31 8"/>')
const parcel = svg('<path d="m64 12 43 21-43 24-43-24Z" fill="#ffce82"/><path d="m21 33 43 24v38L21 73Z" fill="#e6a25e"/><path d="m64 57 43-24v40L64 95Z" fill="#bc7046"/><path d="m37 25 43 23 12-7-43-23Z" fill="#fff0bb"/>')

export const documents = ['Driving licence', 'Registration certificate (RC)', 'Valid insurance', 'PUC certificate, where applicable']
export const documentsSource = 'https://mparivahan.parivahan.gov.in/docs/Advisory1-23-09-19.pdf'

export const chapters = {
  1: {
    character: 'Jason Duval', location: '18 Palmetto Lane, Ocean Beach', time: 'Friday morning',
    dialogue: [
      ['Lucia', 'Jason. Your keys are next to the chai.'],
      ['Jason', 'First car I’ve ever owned. Listen to that engine.'],
      ['Lucia', 'So can the neighbours. Come on, Motor Works is open.'],
    ],
  },
  2: {
    character: 'Lucia Caminos', location: 'Motor Works, Ocean Beach', time: 'Friday afternoon',
    dialogue: [
      ['Jason', 'Runs like a dream. Your turn.'],
      ['Lucia', 'I promised the shopkeeper I’d get this parcel to the market.'],
      ['Jason', 'I’ll hold it. You’d better leave some room behind those autos.'],
    ],
  },
  3: {
    character: 'Jason Duval', location: '18 Palmetto Lane, Ocean Beach', time: 'Saturday, monsoon rain',
    dialogue: [
      ['Niko', 'Slipped on your front steps. Can someone give me a lift?'],
      ['Jason', 'I’ll drive. Lucia, help Niko into the back.'],
      ['Lucia', 'The underpass is flooded. I’ll find us another way to the hospital.'],
    ],
  },
  4: {
    character: 'Lucia Caminos', location: 'Waterfront Hospital', time: 'Saturday evening',
    dialogue: [
      ['Niko', 'Just a sprain. Go on, you two. Save me some cake.'],
      ['Jason', 'The shopkeeper lent us her car for the party. I’ve got the papers.'],
      ['Lucia', 'I’ll drive. Keep those handy, there’s a checkpoint by the pier.'],
    ],
  },
} as const

export const routes: Record<Mission, RouteBrief> = {
  1: {
    title: 'License to Survive', story: 'Jason’s first car is parked outside their flat. Motor Works opens in ten.',
    skill: 'Road Rules', reward: 2000, activity: 'Read the road', lessons: [
      { art: stop, description: 'Red eight-sided sign with STOP lettering', question: 'What do you do at this sign?', choices: ['Come to a full stop', 'Roll through slowly'], answer: 0, hint: 'Bring the wheels to a complete stop before the line.' },
      { art: noEntry, description: 'Red circle with a white horizontal bar', question: 'Can you turn into this street?', choices: ['Yes, if it looks clear', 'Find another way'], answer: 1, hint: 'The white bar closes this entry to traffic from your direction.' },
      { art: speed, description: 'A red ring around the number 40', question: 'What does the 40 tell you?', choices: ['Drive at least 40 km/h', 'Stay at or below 40 km/h'], answer: 1, hint: 'The number is the maximum speed. Conditions may call for less.' },
      { art: crossing, description: 'A triangle showing a person walking over stripes', question: 'Someone is crossing ahead. What now?', choices: ['Slow down and give way', 'Pass before they reach you'], answer: 0, hint: 'Let the person finish crossing safely.' },
    ],
  },
  2: {
    title: 'Bumper to Bumper', story: 'Lucia owes the shopkeeper a delivery. Jason has the parcel, and Lucia has the keys.',
    skill: 'Defensive Driving', reward: 4000, activity: 'Leave a gap', lessons: [
      { art: parcel, description: 'A wrapped delivery parcel', question: 'An auto ahead slows to pick someone up.', choices: ['Ease off and leave space', 'Squeeze past its door'], answer: 0, hint: 'That space gives you time when someone brakes or steps out.' },
    ],
  },
  3: {
    title: 'The Road Is Lying', story: 'Niko needs a lift to hospital. Jason drives through the rain while Lucia finds the way.',
    skill: 'Hazard Handling', reward: 7000, activity: 'Monsoon route', lessons: [
      { art: rain, description: 'A warning sign in standing water', question: 'You can’t see the road under the water.', choices: ['Try the shortcut', 'Take the signed diversion'], answer: 1, hint: 'Water can hide a washed-out road or a deep pothole.' },
      { art: lamp, description: 'A dipped headlamp', question: 'Rain hides the next pothole. How do you approach?', choices: ['Low beams, more space, slow early', 'Brake hard at the last second'], answer: 0, hint: 'Ease off early. Wet roads give your tyres less grip.' },
    ],
  },
  4: {
    title: 'Police, Papers & Pressure', story: 'Lucia has a borrowed car and a party to get to. Jason keeps the papers close.',
    skill: 'City Driver', reward: 10000, activity: 'Read the officer', lessons: [
      { art: officer('stop'), description: 'Officer facing you with a raised palm', question: 'The officer holds a palm towards you.', choices: ['Continue slowly', 'Stop where directed'], answer: 1, hint: 'A raised palm facing you calls you to a stop.' },
      { art: officer('proceed'), description: 'Officer beckoning traffic forward', question: 'The officer beckons you forward.', choices: ['Proceed when clear', 'Turn around'], answer: 0, hint: 'Check the crossing and move when it is safe.' },
      { art: officer('lane'), description: 'Officer directing you into the lane to the left', question: 'The officer directs you into the left lane.', choices: ['Hold your current line', 'Check, signal, then move left'], answer: 1, hint: 'Check the lane and follow the indicated direction safely.' },
    ],
  },
  5: {
    title: 'Free roam', story: 'Take the keys and explore the waterfront at your own pace.',
    skill: 'City Driver', reward: 0, activity: 'Open roads', lessons: [],
  },
}
