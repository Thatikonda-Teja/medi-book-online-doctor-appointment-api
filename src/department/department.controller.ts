import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DepartmentService } from './department.service';
import { DepartmentResponseDto } from './dto/department-response.dto';

@ApiTags('Departments')
@Controller('departments')
export class DepartmentController {
  constructor(private readonly departmentService: DepartmentService) {}

  @Get()
  @ApiOperation({ summary: 'List active departments' })
  @ApiOkResponse({ type: DepartmentResponseDto, isArray: true })
  findActive() {
    return this.departmentService.findActive();
  }
}
