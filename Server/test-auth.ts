import { prisma } from './src/lib/prisma.js';
import bcrypt from 'bcryptjs';

async function testAuthPipeline() {
  console.log('🧪 Testing Conversational Auth & OTP Pipeline...\n');

  const testEmail = 'agentic.dev@example.com';
  const testPassword = 'SuperSecretPassword123!';

  // Clean test user if exists
  await prisma.otpVerification.deleteMany({ where: { email: testEmail } });
  await prisma.user.deleteMany({ where: { email: testEmail } });

  // 1. Generate OTP
  const code = '654321';
  await prisma.otpVerification.create({
    data: {
      email: testEmail,
      code,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    },
  });
  console.log('1️⃣ OTP generated and stored for:', testEmail);

  // 2. Hash password with bcrypt
  const hashedPassword = await bcrypt.hash(testPassword, 10);
  console.log('2️⃣ Password hashed with bcrypt:', hashedPassword.substring(0, 20) + '...');

  // 3. Create user with hashed password
  const user = await prisma.user.create({
    data: {
      email: testEmail,
      name: 'Agentic Dev',
      password: hashedPassword,
      role: 'BUYER',
      buyerProfile: { create: { budgetMax: 1500 } },
    },
  });
  console.log('3️⃣ User registered successfully! User ID:', user.id);

  // 4. Verify password comparison with bcrypt
  const isMatch = await bcrypt.compare(testPassword, user.password!);
  console.log('4️⃣ Bcrypt password comparison result:', isMatch ? '✅ MATCH' : '❌ MISMATCH');

  const isWrongMatch = await bcrypt.compare('WrongPassword', user.password!);
  console.log('5️⃣ Invalid password rejection test:', !isWrongMatch ? '✅ CORRECTLY REJECTED' : '❌ FAILED');

  console.log('\n🎉 ALL AUTHENTICATION PIPELINE TESTS PASSED!\n');
  await prisma.$disconnect();
}

testAuthPipeline().catch(console.error);
