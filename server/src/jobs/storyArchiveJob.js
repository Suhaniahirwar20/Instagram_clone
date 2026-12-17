import cron from "node-cron";
import Story from "../models/storyModel.js";

let isArchiving = false;
let archiveTask = null;

const archiveExpiredStories = async () => {
  if (isArchiving) {
    console.log(
      "Previous story archive job is still running. Skipping this execution.",
    );
    return;
  }

  isArchiving = true;

  try {
    const now = new Date();

    const result = await Story.updateMany(
      {
        expiresAt: { $lte: now },
        isArchived: false,
        isDeleted: false,
      },
      {
        $set: {
          isArchived: true,
          archivedAt: now,
        },
      },
    );

    if (result.modifiedCount > 0) {
      console.log(
        `${result.modifiedCount} expired stories archived successfully.`,
      );
    }
  } catch (error) {
    console.error("Story archive job error:", error.message);
  } finally {
    isArchiving = false;
  }
};

const startStoryArchiveJob = () => {
  if (archiveTask) {
    console.log("Story archive job is already running.");
    return;
  }

  archiveTask = cron.schedule("* * * * *", archiveExpiredStories);

  console.log("Story archive job started.");
};

export default startStoryArchiveJob;
