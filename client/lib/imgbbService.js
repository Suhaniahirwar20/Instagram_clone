export const uploadImage = async (file) => {
  const apiKey = process.env.IMGBB_API_KEY;
  if (!apiKey) {
    throw new Error("Missing IMGBB_API_KEY in environment");
  }

  const formData = new FormData();
  formData.append("image", file);

  const res = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
    method: "POST",
    body: formData,
  });
  const data = await res.json();

  if (!data.success) {
    console.warn("ImgBB unavailable, using fallback image:", data?.error?.message);
    return {
      url: "https://images.pexels.com/photos/3225517/pexels-photo-3225517.jpeg?auto=compress&cs=tinysrgb&w=600",
      type: "image",
      width: 600,
      height: 600,
    };
  }
  return {
    url: data.data.url,
    type: "image",
    width: Number(data.data.width),
    height: Number(data.data.height),
  };
};