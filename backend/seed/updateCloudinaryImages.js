import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { v2 as cloudinary } from "cloudinary";
import productModel from "../models/productModel.js";
import connectDB from "../config/mongodb.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.join(__dirname, "..");

const envPath = path.join(backendRoot, ".env");
dotenv.config({ path: envPath, override: true });

const cloudName = process.env.CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_NAME;
const apiKey = process.env.CLOUDINARY_KEY || process.env.CLOUDINARY_API_KEY;
const apiSecret = process.env.CLOUDINARY_SECRET || process.env.CLOUDINARY_SECRET_KEY;

cloudinary.config({
  cloud_name: cloudName,
  api_key: apiKey,
  api_secret: apiSecret,
});

const isCloudinaryUrl = (url) => typeof url === "string" && url.includes("cloudinary.com");

const getLocalFilePath = (imageUrl) => {
  if (!imageUrl || typeof imageUrl !== "string") return null;

  try {
    if (imageUrl.startsWith("http://") || imageUrl.startsWith("https://")) {
      const parsedUrl = new URL(imageUrl);
      const pathname = parsedUrl.pathname;
      if (pathname.startsWith("/uploads/")) {
        return path.join(backendRoot, "public", pathname.replace(/^\//, ""));
      }
      return null;
    }
  } catch {
    // ignore invalid URL
  }

  const normalized = imageUrl.replace(/^\/+/, "");
  if (normalized.startsWith("uploads/")) {
    return path.join(backendRoot, "public", normalized);
  }

  if (normalized.startsWith("public/uploads/")) {
    return path.join(backendRoot, normalized);
  }

  if (normalized.startsWith("http")) {
    return null;
  }

  return path.join(backendRoot, "public", "uploads", path.basename(normalized));
};

const migrateProductImages = async () => {
  await connectDB();

  const products = await productModel.find({});
  console.log(`Found ${products.length} products to inspect`);

  let updatedCount = 0;

  for (const product of products) {
    const currentImages = Array.isArray(product.image) ? product.image : [product.image].filter(Boolean);
    const updatedImages = [];
    let changed = false;

    for (const imageUrl of currentImages) {
      if (!imageUrl || isCloudinaryUrl(imageUrl)) {
        updatedImages.push(imageUrl);
        continue;
      }

      const localFilePath = getLocalFilePath(imageUrl);
      if (!localFilePath || !fs.existsSync(localFilePath)) {
        updatedImages.push(imageUrl);
        continue;
      }

      try {
        const result = await cloudinary.uploader.upload(localFilePath, {
          resource_type: "image",
          folder: "gift-shop",
        });

        updatedImages.push(result.secure_url);
        changed = true;
        console.log(`Uploaded: ${imageUrl} -> ${result.secure_url}`);
      } catch (error) {
        console.error(`Failed for ${imageUrl}:`, error.message);
        updatedImages.push(imageUrl);
      }
    }

    if (changed) {
      product.image = updatedImages;
      await product.save();
      updatedCount += 1;
    }
  }

  console.log(`Migration complete. Updated ${updatedCount} products.`);
  process.exit(0);
};

migrateProductImages().catch((error) => {
  console.error(error);
  process.exit(1);
});
