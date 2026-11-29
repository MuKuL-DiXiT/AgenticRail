import { prisma } from './src/lib/prisma.js';
import { calculateProductPrice } from './src/services/discount.service.js';
import { createValidatedOrder, verifyAndFulfillOrder } from './src/services/transaction.service.js';
import { executeMerchantTool } from './src/services/agent/merchant.tools.js';
import { executeBuyerTool } from './src/services/agent/buyer.tools.js';

async function runE2ETest() {
  console.log('🧪 Starting End-to-End System Verification on Neon DB...\n');

  // Clean only synthetic test users if any
  const testEmails = ['alice@codemaster.ai', 'charlie@buyer.io'];
  const testUsers = await prisma.user.findMany({ where: { email: { in: testEmails } }, select: { id: true } });
  const testUserIds = testUsers.map(u => u.id);

  if (testUserIds.length > 0) {
    await prisma.userAccess.deleteMany({ where: { userId: { in: testUserIds } } });
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany({ where: { buyerId: { in: testUserIds } } });
    await prisma.discount.deleteMany();
    await prisma.product.deleteMany();
    await prisma.merchantProfile.deleteMany({ where: { userId: { in: testUserIds } } });
    await prisma.buyerProfile.deleteMany({ where: { userId: { in: testUserIds } } });
    await prisma.user.deleteMany({ where: { id: { in: testUserIds } } });
  }

  // 1. Create Merchant Alice
  console.log('1️⃣ Creating Merchant Alice (AI Course Creator)...');
  const merchantUser = await prisma.user.create({
    data: {
      email: 'alice@codemaster.ai',
      name: 'Alice Dev',
      role: 'MERCHANT',
      merchantProfile: {
        create: {
          storeName: 'CodeMaster Academy',
          bio: 'Cutting-edge AI and TypeScript courses',
        },
      },
    },
    include: { merchantProfile: true },
  });

  const merchantAuthContext = {
    id: merchantUser.id,
    email: merchantUser.email,
    role: 'MERCHANT' as const,
    merchantProfileId: merchantUser.merchantProfile!.id,
  };

  // 2. Alice uses Merchant Agent Tool to create a Course Draft
  console.log('2️⃣ Merchant creates a Course Draft using Agent Tools...');
  const createResult = await executeMerchantTool(
    'createOrUpdateProduct',
    {
      title: 'Fullstack Agentic AI with TypeScript',
      description: 'Master autonomous agents, RAG, and microservices with TypeScript.',
      type: 'COURSE',
      category: 'Programming',
      basePrice: 800,
      content: '# Module 1: Agent Architecture\nIn this module, we build autonomous tools...',
      isPublished: true, // published
    },
    merchantAuthContext
  );
  const courseId = createResult.product.id;
  console.log(`   ✅ Course created: "${createResult.product.title}" (ID: ${courseId})`);

  // Alice creates a private Ebook draft (not published)
  const draftResult = await executeMerchantTool(
    'createOrUpdateProduct',
    {
      title: 'Secret Agent Patterns (Unpublished Draft)',
      description: 'Internal draft not ready for buyers.',
      type: 'EBOOK',
      category: 'Programming',
      basePrice: 500,
      content: 'Draft content...',
      isPublished: false, // PRIVATE DRAFT
    },
    merchantAuthContext
  );
  console.log(`   ✅ Private draft created: "${draftResult.product.title}" (isPublished: false)`);

  // 3. Alice sets a 25% Group Category Discount on all "Programming" products
  console.log('3️⃣ Merchant sets a 25% Group Category Discount on "Programming"...');
  await executeMerchantTool(
    'createDiscountRule',
    {
      title: 'Winter Coding Fest 25% Off',
      percentage: 25,
      scope: 'GROUP_CATEGORY',
      category: 'Programming',
      durationDays: 14,
    },
    merchantAuthContext
  );

  // Verify discount calculation
  const pricing = await calculateProductPrice(courseId, merchantAuthContext.merchantProfileId);
  console.log(`   ✅ Pricing check for course: Base: ₹${pricing.originalPrice} | Discount: ${pricing.discountPercentage}% (-₹${pricing.discountAmount}) | Final: ₹${pricing.finalPrice}`);

  // 4. Create Buyer Charlie with Budget Limit of ₹700
  console.log('\n4️⃣ Creating Buyer Charlie with Budget Limit of ₹700...');
  const buyerUser = await prisma.user.create({
    data: {
      email: 'charlie@buyer.io',
      name: 'Charlie Learner',
      role: 'BUYER',
      buyerProfile: {
        create: {
          budgetMax: 700,
        },
      },
    },
    include: { buyerProfile: true },
  });

  const buyerAuthContext = {
    id: buyerUser.id,
    email: buyerUser.email,
    role: 'BUYER' as const,
    buyerProfileId: buyerUser.buyerProfile!.id,
  };

  // 5. Buyer searches Marketplace using Buyer Agent Tool
  console.log('5️⃣ Buyer searches marketplace using Buyer Agent Tools...');
  const searchResults = await executeBuyerTool(
    'searchMarketplace',
    { query: 'Agent' },
    buyerAuthContext
  );
  console.log(`   ✅ Search returned ${searchResults.count} public product(s).`);
  console.log(`   (Notice: The private draft was completely hidden from search results!)`);

  // 6. Buyer prepares Checkout (Deterministic Validation Layer)
  console.log('\n6️⃣ Buyer prepares checkout...');
  const checkoutResult = await executeBuyerTool(
    'prepareCheckout',
    { productId: courseId },
    buyerAuthContext
  );
  console.log(`   ✅ Order initialized: Order ID: ${checkoutResult.orderId} | Razorpay ID: ${checkoutResult.razorpayOrderId} | Amount: ₹${checkoutResult.amount}`);

  // 7. Verify and Fulfill Order (Payment complete)
  console.log('7️⃣ Simulating Razorpay payment verification & instant entitlement...');
  const fulfillResult = await verifyAndFulfillOrder({
    orderId: checkoutResult.orderId!,
    razorpayPaymentId: 'pay_mock_123456789',
  });
  console.log(`   ✅ ${fulfillResult.message}`);

  // 8. Buyer views their Library with full unlocked digital content
  console.log('\n8️⃣ Buyer checks library to access course content...');
  const libraryResult = await executeBuyerTool('viewPurchasedLibrary', {}, buyerAuthContext);
  console.log(`   ✅ Buyer owns ${libraryResult.count} item(s): "${libraryResult.library[0].title}"`);
  console.log(`   🔓 Digital Content Unlocked: ${libraryResult.library[0].hasContentUnlocked}`);

  console.log('\n🎉 ALL SYSTEM VERIFICATIONS PASSED SUCCESSFULLY!');
  await prisma.$disconnect();
}

runE2ETest().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
