import StoryHighlight from "../models/storyHighlightModel.js";

// Remove a story from all highlights and delete empty highlights
export const removeStoryFromAllHighlights = async (storyId) => {
  const highlights = await StoryHighlight.find({
    stories: storyId,
  });

  for (const highlight of highlights) {
    highlight.stories = highlight.stories.filter(
      (id) => id.toString() !== storyId.toString(),
    );

    // Delete the highlight if no stories remain
    if (highlight.stories.length === 0) {
      await StoryHighlight.deleteOne({ _id: highlight._id });
    } else {
      await highlight.save();
    }
  }
};

// Update the cover image when a highlighted slide is deleted
export const updateHighlightCover = async (
  storyId,
  deletedMediaUrl,
  replacementMediaUrl,
) => {
  await StoryHighlight.updateMany(
    {
      stories: storyId,
      coverImage: deletedMediaUrl,
    },
    {
      $set: { coverImage: replacementMediaUrl },
    },
  );
};
