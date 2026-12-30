import mongoose from "mongoose";
import dotenv from "dotenv";
import { User } from "../models/user.model.js";
import { Student } from "../models/student.model.js";
import { StudentCourse } from "../models/student-course.model.js";
import { StudentBatch } from "../models/student-batch.model.js";
import { StudentEnrollment } from "../models/student-enrollment.model.js";
import { StudentAnnouncement } from "../models/student-announcement.model.js";

dotenv.config();

async function seedStudentDemo() {
  const mongoUri =
    process.env.MONGO_URI ||
    process.env.MONGODB_URI ||
    "mongodb://127.0.0.1:27017/Softverra";

  await mongoose.connect(mongoUri);

  const demoEmail = "student@softverra.tech";
  const demoPassword = process.env.DEMO_STUDENT_PASSWORD || "Student@2026!";

  // 1. Ensure Demo Student User
  let user = await User.findOne({ email: demoEmail });
  if (!user) {
    user = await User.create({
      name: "Aarav Sharma (Demo Intern)",
      email: demoEmail,
      password: demoPassword,
      role: "STUDENT",
      status: "active",
      jobTitle: "Full Stack Intern",
    });
    console.log(`✅ Created demo Student User: ${demoEmail}`);
  } else {
    user.role = "STUDENT";
    user.status = "active";
    await user.save();
    console.log(`ℹ️ Demo Student User already exists: ${demoEmail}`);
  }

  // 2. Ensure Course
  let course = await StudentCourse.findOne({ code: "FS-INTERN-2026" });
  if (!course) {
    course = await StudentCourse.create({
      code: "FS-INTERN-2026",
      title: "Full Stack Web Development Internship",
      description: "Hands-on production training in React, Next.js, Node.js, and MongoDB.",
      durationWeeks: 4,
      milestones: [
        { key: "m1", title: "Frontend Architecture & Tailwind", order: 1, weight: 25 },
        { key: "m2", title: "REST APIs & MongoDB Modeling", order: 2, weight: 25 },
        { key: "m3", title: "Authentication & Role Access", order: 3, weight: 25 },
        { key: "m4", title: "Capstone Deployment & Review", order: 4, weight: 25 },
      ],
      isActive: true,
    });
    console.log(`✅ Created demo StudentCourse: ${course.code}`);
  }

  // 3. Ensure Batch
  const startDate = new Date();
  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + 28);

  let batch = await StudentBatch.findOne({ code: "BATCH-DEMO-2026" });
  if (!batch) {
    batch = await StudentBatch.create({
      code: "BATCH-DEMO-2026",
      name: "Demo Internship Batch (4 Weeks)",
      courseId: course._id,
      startDate,
      endDate,
      timezone: "Asia/Kolkata",
      scheduleDays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
      status: "active",
      maxCapacity: 50,
    });
    console.log(`✅ Created demo StudentBatch: ${batch.code}`);
  }

  // 4. Ensure Student Profile
  let student = await Student.findOne({ email: demoEmail });
  if (!student) {
    student = await Student.create({
      studentId: "NVX-STU-DEMO-01",
      userId: user._id,
      name: "Aarav Sharma (Demo Intern)",
      email: demoEmail,
      phone: "+91 98765 00001",
      courseId: course._id,
      batchId: batch._id,
      joiningDate: startDate,
      completionDate: endDate,
      status: "active",
      bio: "Demo student account for testing the Softverra Student Portal.",
      skills: ["TypeScript", "React", "Next.js", "Node.js"],
      timezone: "Asia/Kolkata",
    });
    console.log(`✅ Created demo Student profile: ${student.studentId}`);
  }

  // 5. Ensure Enrollment
  const existingEnrollment = await StudentEnrollment.findOne({
    studentId: student._id,
    courseId: course._id,
  });
  if (!existingEnrollment) {
    await StudentEnrollment.create({
      studentId: student._id,
      courseId: course._id,
      batchId: batch._id,
      enrolledAt: startDate,
      status: "active",
      completedMilestones: ["m1"],
    });
    console.log("✅ Created demo StudentEnrollment");
  }

  // 6. Welcome Announcement
  const existingAnnouncement = await StudentAnnouncement.findOne({
    title: "Welcome to Softverra Student Portal",
  });
  if (!existingAnnouncement) {
    await StudentAnnouncement.create({
      title: "Welcome to Softverra Student Portal",
      content:
        "Your internship batch is active. Track your tasks, attendance, schedule, and completion status here.",
      priority: "normal",
      targetBatchId: batch._id,
      publishedBy: user._id,
      publishedByName: "Softverra Admin",
      isPublished: true,
    });
    console.log("✅ Created demo StudentAnnouncement");
  }

  await mongoose.disconnect();
  console.log("\n🎉 Demo Student Account Ready!");
  console.log(`   Email:    ${demoEmail}`);
  console.log(`   Password: ${demoPassword}`);
}

seedStudentDemo()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Failed to seed demo student:", err);
    process.exit(1);
  });
