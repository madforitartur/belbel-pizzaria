import { json } from './_lib/http.js';
import { stripeConfigured } from './_lib/stripe.js';

export function GET() {
  return json({
    online: stripeConfigured() && Boolean(process.env.FIREBASE_SERVICE_ACCOUNT),
    testMode: !process.env.STRIPE_SECRET_KEY?.startsWith('sk_live_'),
  });
}
