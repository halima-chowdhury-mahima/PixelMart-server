import mongoose, { Schema, Document } from "mongoose";

export interface IProfile extends Document {
  userId: string;
  location: string;
  bio: string;
}

const profileSchema = new Schema<IProfile>(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    location: {
      type: String,
      default: "",
      trim: true,
      maxlength: 120,
    },
    bio: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
  }
);

const Profile =
  mongoose.models.Profile ||
  mongoose.model<IProfile>("Profile", profileSchema);

export default Profile;