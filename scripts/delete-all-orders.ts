import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const dbUrl = process.env.DATABASE_URL || '<not-set>';
  console.log('Using DATABASE_URL:', dbUrl.startsWith('postgres') ? dbUrl.replace(/(postgres:\/\/)([^@]+@)/, '$1***@') : dbUrl);

  // 1) Preview counts
  const totalOrders = await prisma.order.count();
  console.log('\nOrders found:', totalOrders);

  if (totalOrders === 0) {
    console.log('No orders to delete. Exiting.');
    return;
  }

  // Show sample orders
  const sample = await prisma.order.findMany({
    take: 10,
    select: { id: true, orderNumber: true, customerName: true, customerEmail: true, createdAt: true },
    orderBy: { createdAt: 'desc' }
  });
  console.log('\nSample orders (most recent):', sample);

  console.log('\nNOTE: This script will DELETE all rows in the `orders` table.');
  console.log('OrderItems attached to deleted orders will be removed by the DB cascade.');
  console.log('This script will NOT delete products, users, payments, addresses, or other unrelated data.');

  // Safety guard: require explicit env var to proceed
  if (!process.env.CONFIRM_DELETE) {
    console.log('\nTo proceed with deletion, re-run this script with the environment variable `CONFIRM_DELETE=1`.');
    console.log('Example:');
    console.log('  CONFIRM_DELETE=1 npx ts-node --transpile-only scripts/delete-all-orders.ts');
    return;
  }

  // Final confirmation prompt in interactive environments is not reliable here; rely on CONFIRM_DELETE.
  console.log('\nCONFIRM_DELETE detected — proceeding to delete all orders...');

  // Perform deletion
  const deleted = await prisma.order.deleteMany({});
  console.log(`Deleted ${deleted.count} orders.`);

  // Verify dependent order_items count
  const remainingItems = await prisma.orderItem.count();
  console.log('Remaining order_items count:', remainingItems);
}

main()
  .catch((e) => {
    console.error('Error during delete-all-orders:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
