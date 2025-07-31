import { TypeOrmModule } from "@nestjs/typeorm";
import { Role } from "./entity/role.entity";
import { RoleService } from "./role.service";
import { RoleController } from "./role.controller";
import { Module } from "@nestjs/common";

@Module({
  imports: [TypeOrmModule.forFeature([Role])],
  providers: [RoleService],
  controllers: [RoleController],
  exports: [RoleService],
})
export class RoleModule {}
