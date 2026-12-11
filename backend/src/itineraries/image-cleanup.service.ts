import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Post } from '../blog/schemas/post.schema';
import { UploadsService } from '../uploads/uploads.service';
import { Activity, ActivityDocument } from './schemas/activity.schema';

/**
 * GEN-08: delete image files that are no longer referenced by an activity or a
 * blog post. Kept separate from ActivityImagesService so that
 * ItinerariesService can use it without a circular dependency.
 */
@Injectable()
export class ImageCleanupService {
  private readonly logger = new Logger(ImageCleanupService.name);

  constructor(
    @InjectModel(Activity.name)
    private readonly activityModel: Model<ActivityDocument>,
    @InjectModel(Post.name) private readonly postModel: Model<Post>,
    private readonly uploadsService: UploadsService,
  ) {}

  async deleteUnusedFiles(urls: string[]) {
    const results = await Promise.allSettled(
      urls.map(async (url) => {
        const [usedByActivity, usedByPost] = await Promise.all([
          this.activityModel.exists({ images: url }).exec(),
          this.postModel.exists({ images: url }).exec(),
        ]);
        if (!usedByActivity && !usedByPost) {
          await this.uploadsService.deleteByUrl(url);
        }
      }),
    );
    for (const result of results) {
      if (result.status === 'rejected') {
        this.logger.warn(
          `Could not delete an image file: ${String(result.reason)}`,
        );
      }
    }
  }
}
