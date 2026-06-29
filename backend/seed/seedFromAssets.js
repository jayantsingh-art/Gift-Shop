import mongoose from "mongoose";
import dotenv from "dotenv";
import { readFile, copyFile, mkdir } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import productModel from "../models/productModel.js";
import fs from "fs";

dotenv.config();

const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI;
if (!MONGO_URI) {
  console.error("MONGODB_URI not set in environment");
  process.exit(1);
}

async function parseProductsFromAssets() {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const assetsPath = path.join(__dirname, "..", "..", "frontend", "src", "assets", "assets.js");

  const content = await readFile(assetsPath, "utf8");

  // Extract the products array literal between 'export const products = [' and the closing '];'
  const match = content.match(/export\s+const\s+products\s*=\s*\[([\s\S]*?)\];/m);
  if (!match) throw new Error("products array not found in assets.js");

  const productsText = match[1];

  // Parse import lines to map variable -> filename
  const importRe = /import\s+(\w+)\s+from\s+\"\.\/([^\"]+)\"\s*;/g;
  const imports = {};
  let im;
  while ((im = importRe.exec(content))) {
    imports[im[1]] = im[2];
  }

  // prepare uploads dir in backend
  const uploadsDir = path.join(__dirname, "..", "public", "uploads");
  await mkdir(uploadsDir, { recursive: true });

  // Find each product object by matching balanced braces roughly (non-greedy)
  const itemRegex = /\{([\s\S]*?)\}(?=,?\s*\n\s*\{|$)/g;
  const items = [];
  let m;
  while ((m = itemRegex.exec(productsText))) {
    const objText = m[0];

    const getString = (key) => {
      const re = new RegExp(key + "\\s*:\\s*\"([\\s\\S]*?)\"", "m");
      const r = objText.match(re);
      return r ? r[1] : null;
    };

    const getNumber = (key) => {
      const re = new RegExp(key + "\\s*:\\s*([0-9]+)", "m");
      const r = objText.match(re);
      return r ? Number(r[1]) : null;
    };

    const getBoolean = (key) => {
      const re = new RegExp(key + "\\s*:\\s*(true|false)", "m");
      const r = objText.match(re);
      return r ? r[1] === "true" : null;
    };

    const getArray = (key) => {
      const re = new RegExp(key + "\\s*:\\s*\\[([\\s\\S]*?)\\]", "m");
      const r = objText.match(re);
      if (!r) return [];
      // extract identifiers (e.g., p_img1, p_img2_1)
      const elems = Array.from(r[1].matchAll(/([a-zA-Z0-9_]+)/g)).map((x) => x[1]);
      return elems;
    };

    const _id = getString("_id");
    const name = getString("name");
    const description = getString("description");
    const price = getNumber("price");
    const category = getString("category");
    const subCategory = getString("subCategory");
    const sizes = getArray("sizes");
    const date = getNumber("date");
    const bestseller = getBoolean("bestseller");

    // Map image variables to actual filenames, copy to backend uploads, and build URLs
    const imageVars = getArray("image");
    const imageFiles = [];
    for (const v of imageVars) {
      const filename = imports[v];
      if (!filename) continue;
      const srcPath = path.join(__dirname, "..", "..", "frontend", "src", "assets", filename);
      const destPath = path.join(uploadsDir, filename);
      try {
        // copy file if not exists
        if (!fs.existsSync(destPath)) {
          await copyFile(srcPath, destPath);
        }
        const backendBase = process.env.BACKEND_URL || process.env.FRONTEND_BACKEND_URL || "http://localhost:4000";
        imageFiles.push(`${backendBase}/uploads/${filename}`);
      } catch (err) {
        console.warn(`Could not copy image ${filename}:`, err.message);
      }
    }

    items.push({ _id, name, description, price, image: imageFiles, category, subCategory, sizes, date, bestseller });
  }

  return items;
}

async function seed() {
  try {
    const products = await parseProductsFromAssets();
    if (!products.length) {
      console.error("No products parsed from assets.js");
      process.exit(1);
    }

    await mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });
    console.log("Connected to MongoDB");

    // Optionally clear existing products
    await productModel.deleteMany({});

    const toInsert = products.map(({ _id, ...rest }) => rest);
    const inserted = await productModel.insertMany(toInsert);
    console.log(`Inserted ${inserted.length} products`);
  } catch (err) {
    console.error("Seeding error:", err);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

seed();
