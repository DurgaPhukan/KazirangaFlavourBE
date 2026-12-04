import 'dotenv/config';
import mongoose from 'mongoose';
import { config } from '../config/index.js';
import { Product, Category } from '../models/index.js';

// Replaces image URLs that no longer resolve with working ones.
const MAP: Record<string, string> = {
  '1619546952812-a6c7e6d4b22c': '1508061253366-f7da158b6d46',
  '1587049352846-4a222e784720': '1471943311424-646960669fbc',
  '1628408891009-85f2a86d4c7f': '1631452180519-c014fe946bc7',
  '1574083772934-27a3c6d8e6f0': '1505576399279-565b52d4ac71',
};

await mongoose.connect(config.mongodb.uri);
let n = 0;
for (const [oldId, newId] of Object.entries(MAP)) {
  for (const p of await Product.find({ images: { $regex: oldId } })) {
    p.images = p.images.map((u) => u.replace(oldId, newId));
    await p.save();
    n++;
  }
  for (const c of await Category.find({ image: { $regex: oldId } })) {
    c.image = c.image!.replace(oldId, newId);
    await c.save();
    n++;
  }
}
console.log(`Updated ${n} documents`);
await mongoose.disconnect();
