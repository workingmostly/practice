/** What the coach sends with a client's plan link. */
export const planMessage = (first: string, link: string) => `Hi ${first}, here's your training plan. Open it on your phone when you train: ${link}`
/** The same for their nutrition plan, from the iPhone app. */
export const nutritionMessage = (first: string, link: string) => `Hi ${first}, here's your nutrition plan, with your targets and food diary: ${link}`
