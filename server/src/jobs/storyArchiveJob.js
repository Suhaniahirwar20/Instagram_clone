import cron from "node-cron";
import Story from "../models/storyModel.js";

const archiveExpiredStories = async () => {
  try {
    const result = await Story.updateMany(
      {
        expiresAt: { $lte: new Date() },
        isArchived: false,
        isDeleted: false,
      },
      {
        $set: {
          isArchived: true,
          archivedAt: new Date(),
        },
      }
    );

    if (result.modifiedCount > 0) {
      console.log(
        `${result.modifiedCount} expired stories archived successfully.`
      );
    }
  } catch (error) {
    console.error("Story archive job error:", error);
  }
};

const startStoryArchiveJob = () => {
  // Run the archive task every minute
  cron.schedule("* * * * *", archiveExpiredStories);

  console.log("Story archive job started.");
};

export default startStoryArchiveJob;
