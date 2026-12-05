import cloudinary from "../config/cloudinary.js";
import { Readable } from "stream";

export const uploadStoryMedia = (file) => {
  return new Promise((resolve, reject) => {
    const resourceType = file.mimetype.startsWith("video/")
      ? "video"
      : "image";

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "instai/stories",
        resource_type: resourceType,
        transformation:
          resourceType === "image"
            ? [{ quality: "auto", fetch_format: "auto" }]
            : undefined,
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          type: resourceType,
          width: result.width,
          height: result.height,
          duration: result.duration || undefined,
        });
      },
    );

    Readable.from(file.buffer).pipe(uploadStream);
  });
};

export const deleteStoryMedia = async (publicId, type) => {
  const resourceType = type === "video" ? "video" : "image";

  return cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType,
  });
};
