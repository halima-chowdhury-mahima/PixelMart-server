import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";
import { MongoClient } from "mongodb";

const mongoURI = process.env.MONGODB_URI;
const authSecret = process.env.BETTER_AUTH_SECRET;
const authURL = process.env.BETTER_AUTH_URL;

// Google OAuth credentials
const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

if (!googleClientId || !googleClientSecret) {
  throw new Error("Google OAuth credentials are missing.");
}

if (!mongoURI) {
  throw new Error("MONGODB_URI is missing.");
}

if (!authSecret) {
  throw new Error("BETTER_AUTH_SECRET is missing.");
}

if (!authURL) {
  throw new Error("BETTER_AUTH_URL is missing.");
}

const client = new MongoClient(mongoURI);

await client.connect();

const db = client.db("pixelmart");

const trustedOrigins = [
  process.env.CLIENT_URL,
  "https://pixel-mart-client-gj3c.vercel.app",
  "http://localhost:3000",
].filter((origin): origin is string => Boolean(origin));

export const auth = betterAuth({
  database: mongodbAdapter(db, {
    client,
  }),

  secret: authSecret,

  baseURL: authURL,

  trustedOrigins,

  emailAndPassword: {
    enabled: true,
  },

  socialProviders: {
  google: {
    clientId: googleClientId,
    clientSecret: googleClientSecret,
  },
},

  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "Buyer",
        input: false,
      },
    },
  },

  plugins: [
    jwt({
      jwt: {
        definePayload: ({ user }) => ({
          id: user.id,
          email: user.email,
          role: user.role,
        }),
      },
    }),
  ],

  advanced: {
    defaultCookieAttributes: {
      sameSite: "none",
      secure: true,
      httpOnly: true,
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
});