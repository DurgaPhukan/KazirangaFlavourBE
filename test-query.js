import mongoose from 'mongoose';

const MONGODB_URI = 'mongodb+srv://durgaphukan99_db_user:zMdoYgXV1HgAsHet@cluster0.bvaaxv2.mongodb.net/kaziranga-flavours?retryWrites=true&w=majority&appName=Cluster0';

mongoose.connect(MONGODB_URI);

const categorySchema = new mongoose.Schema({
  name: String,
  slug: String,
  description: String,
  image: String,
  parentId: mongoose.Schema.Types.ObjectId,
  isActive: Boolean,
  order: Number,
}, { timestamps: true });

const Category = mongoose.model('Category', categorySchema);

async function test() {
  try {
    console.log('Querying categories...');
    const categories = await Category.find({ isActive: true }).lean();
    console.log('Found:', categories.length, 'categories');
    console.log('\nFirst category:');
    console.log(JSON.stringify(categories[0], null, 2));
    console.log('\nAll category names:');
    categories.forEach(cat => {
      console.log(`- ${cat.name} (${cat.slug})`);
    });
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await mongoose.connection.close();
  }
}

test();
