import { TypeOrmModule } from "@nestjs/typeorm";
import { Role } from "./entity/role.entity";
import { RoleService } from "./role.service";
import { RoleController } from "./role.controller";
import { Module } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt.guard";
import { RolesGuard } from "./roles.guard";

@Module({
  imports: [TypeOrmModule.forFeature([Role])],
  providers: [RoleService, JwtAuthGuard, RolesGuard],
  controllers: [RoleController],
  exports: [RoleService],
})
export class RoleModule {}
