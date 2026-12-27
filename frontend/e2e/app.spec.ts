import { expect, test } from '@playwright/test';

const SHOT_DIR = 'test-results/screenshots';

const VIEWPORTS = [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 1366, height: 768 },
  { width: 1280, height: 800 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 430, height: 932 },
  { width: 390, height: 844 },
  { width: 360, height: 800 },
];

test.describe('Phase 1 UI & Responsive Verification', () => {
  test('captures all required screens, checks console errors, and checks 9 viewports', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 1366, height: 768 });

    // 1. Login page
    await page.goto('/login');
    await expect(page.getByText('Welcome back')).toBeVisible();
    await page.screenshot({ path: `${SHOT_DIR}/04-login-page.png`, fullPage: true });

    // 2. Admin dashboard
    await page.getByRole('button', { name: 'Admin' }).click();
    await expect(page.getByText('Total Students')).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${SHOT_DIR}/01-admin-dashboard.png`, fullPage: true });

    // Check zero horizontal overflow across all 9 viewports on Admin dashboard
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(100);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `Horizontal overflow at ${vp.width}x${vp.height}`).toBe(false);
    }

    // Back to laptop 1366x768
    await page.setViewportSize({ width: 1366, height: 768 });

    // 3. Collapsed sidebar
    await page.getByRole('button', { name: 'Collapse sidebar' }).click();
    await page.waitForTimeout(260);
    await page.screenshot({ path: `${SHOT_DIR}/08-collapsed-sidebar.png`, fullPage: true });
    await page.getByRole('button', { name: 'Expand sidebar' }).click();
    await page.waitForTimeout(200);

    // 4. Student Management landing page
    await page.getByRole('link', { name: 'Students' }).click();
    await expect(page.getByRole('heading', { name: 'Student Management' })).toBeVisible();
    await page.screenshot({ path: `${SHOT_DIR}/05-students-page.png`, fullPage: true });

    // 5. Attendance landing page
    await page.getByRole('link', { name: 'Attendance' }).click();
    await expect(page.getByRole('heading', { name: 'Attendance Management' })).toBeVisible();
    await page.screenshot({ path: `${SHOT_DIR}/06-attendance-page.png`, fullPage: true });

    // 6. Teacher dashboard
    await page.goto('/login');
    await page.getByRole('button', { name: 'Teacher' }).click();
    await expect(page.getByText('Assigned Batches', { exact: true })).toBeVisible();
    await page.screenshot({ path: `${SHOT_DIR}/02-teacher-dashboard.png`, fullPage: true });

    // 7. Student dashboard
    await page.goto('/login');
    await page.getByRole('button', { name: 'Student' }).click();
    await expect(page.getByText('Attendance Percentage')).toBeVisible();
    await page.screenshot({ path: `${SHOT_DIR}/03-student-dashboard.png`, fullPage: true });

    // 8. Mobile dashboard (390 x 844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/student/dashboard');
    await expect(page.getByText('Attendance Percentage')).toBeVisible();
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(mobileOverflow, 'Mobile horizontal overflow at 390x844').toBe(false);
    await page.screenshot({ path: `${SHOT_DIR}/07-mobile-dashboard.png`, fullPage: true });

    // 9. Component showcase (dev only)
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/dev/ui-kit');
    await expect(page.getByRole('heading', { name: 'Developer UI Kit' })).toBeVisible();
    await page.screenshot({ path: `${SHOT_DIR}/09-ui-kit.png`, fullPage: true });

    expect(consoleErrors, `Console/page errors: ${consoleErrors.join('; ')}`).toEqual([]);
  });
});
