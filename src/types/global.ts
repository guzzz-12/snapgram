export type MessageTypes = "text" | "image" | "audio" | "imageWithText" | "userAddedToGroup" | "userLeftGroup" | "userKickedFromGroup";

export type UserType = {
  _id: string;
  clerkId: string;
  email: string;
  fullName: string;
  username: string;
  bio: string;
  profilePicture: string;
  coverPicture: string;
  location: string;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  isFollowing: boolean; // true si el usuario actual sigue al usuario consultado
  isFollowedBy: boolean; // true si el usuario consultado sigue al usuario actual
  isDisabled: boolean;
  isVerified: boolean;
  hasCryptoKeys: boolean;
  createdAt: string;
  updatedAt: string;
}

export type LikeType = {
  _id: string;
  user: {
    _id: string;
    clerkId: string;
    fullName: string;
    profilePicture: string;
    username: string;
  },
  post: {
    _id: string;
  },
  comment: {
    _id: string;
  }
}

export type ChangeLogType = {
  _id: string;
  previousContent: string;
  editedAt: string;
}

export type PostType = {
  _id: string;
  user: UserType;
  content: string;
  imageUrls: string[];
  postType: "textWithImage" | "text" | "image" | "repost";
  changeLog: ChangeLogType[];
  createdAt: string;
  updatedAt: string;
}

export type PostWithLikes = {
  _id: string;
  user: {
    _id: string;
    clerkId: string;
    fullName: string;
    username: string;
    profilePicture: string;
  };
  content: string;
  imageUrls: string[];
  postType: "textWithImage" | "text" | "image" | "repost";
  originalPost: PostType | null;
  likes: LikeType[];
  isLiked: boolean;
  likesCount: number;
  commentsCount: number;
  sharedCount: number;
  changeLog: ChangeLogType[];
  createdAt: string;
  updatedAt: string;
}

export type StoryType = {
  _id: string;
  user: UserType;
  content: string;
  textColor: string;
  textBgColor: string;
  textPosition?: {
    x: number;
    y: number;
  };
  textSize?: number;
  textAlign?: "left" | "center" | "right";
  mediaUrl: string;
  mediaType: "text" | "image" | "video";
  backgroundColor: string;
  imageSize: "cover" | "contain";
  seenBy: {
    user: UserType;
    seenAt: string;
  }[];
  likedBy: {
    user: string;
    likedAt: string;
  }[];
  createdAt: string;
  updatedAt: string;
};

export type FollowerType = {
  _id: string;
  followerData: {
    _id: string;
    clerkId: string;
    username: string;
    fullName: string;
    profilePicture: string;
  },
  isFollowingBack: boolean;
  followingSince: string;
};

export type FollowedType = {
  _id: string;
  followedData: {
    _id: string;
    clerkId: string;
    username: string;
    fullName: string;
    profilePicture: string;
  },
  followingSince: string;
};

export type UsersHavingStories = {
  _id: string;
  clerkId: string;
  fullName: string;
  username: string;
  profilePicture?: string;
  lastStoryCreatedAt: string;
}

export type UserWithStories = {
  _id: string;
  clerkId: string;
  fullName: string;
  username: string;
  profilePicture?: string;
  stories: StoryType[];
}

export type Comment = {
  _id: string;
  user: UserType;
  post: {
    _id: string;
    userId: string;
  };
  parent: Comment | null;
  content: string;
  commentType: "text" | "image" | "video";
  mediaUrl: string;
  changeLog: ChangeLogType[];
  repliesCount: number;
  createdAt: string;
  updatedAt: string;
}

export type SearchUsersResult = {
  _id: string;
  bio: string;
  clerkId: string;
  createdAt: string;
  followersCount: number;
  followingCount: number;
  fullName: string;
  isFollowing: boolean;
  isVerified: boolean;
  location: string;
  profilePicture: string;
  username: string;
};

export type HashtagType = {
  _id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export type HashtagWithPostsCount = {
  _id: string;
  title: string;
  postsCount: number;
  createdAt: string;
}

export type Notifications = "follow" | "like" | "comment" | "reply" | "postShared" | "storyLiked";

export type NotificationType = {
  _id: string;
  sender: UserType;
  recipient: string;
  notificationType: Notifications;
  onModel: "User" | "Post" | "Comment" | "Story";
  onItem: PostType | Comment | UserType | StoryType;
  originalPost: PostType | null;
  isSeen: boolean;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ChatType = {
  _id: string;
  type: "private" | "group";
  participants: UserType[];
  groupName: string | null;
  groupAdmin: UserType | null;
  groupPicture: string | null;
  groupDescription: string | null;
  lastMessage: MessageType | null;
  unseenMessages: {
    _id: string;
    user: string;
    count: number
  }[];
  createdAt: string;
  updatedAt: string;
}

export type MessageType = {
  _id: string;
  chat: string;
  sender: UserType;
  text: string | null;
  fileUrls: string | null;
  fileIds: string[];
  seenBy: {
    user: UserType;
    seenAt: string
  }[];
  deletedFor: string[];
  deletedForAll: boolean;
  type: MessageTypes;
  userWhoLeft: UserType | null;
  kickedBy: UserType | null;
  kickedUser: UserType | null;
  addedBy: UserType | null;
  addedUser: UserType | null;
  cryptoKeys: {
    userId: string;
    encryptedKey: string
  }[];
  initVector: string;
  history: {
    _id: string;
    previousContent: string;
    editedAt: string;
    iv: string;
  }[] | null;
  createdAt: string;
  updatedAt: string;
}