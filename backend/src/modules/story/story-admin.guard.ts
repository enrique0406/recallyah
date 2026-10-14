import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class StoryAdminGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.get<string>('STORY_ADMIN_KEY');
    const header = context.switchToHttp().getRequest().headers['x-story-admin'];
    if (!expected || header !== expected) {
      throw new UnauthorizedException();
    }
    return true;
  }
}
