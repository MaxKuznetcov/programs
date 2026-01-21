import {HttpException, HttpStatus, Injectable, NotFoundException} from '@nestjs/common';
import {User} from "./users.model";
import {InjectModel} from "@nestjs/sequelize";
import {CreateUserDto} from "./dto/create-user.dto";
import {RolesService} from "../roles/roles.service";
import {AddRoleDto} from "./dto/add-role.dto";
import {BanUserDto} from "./dto/ban-user.dto";
import {Role} from "../roles/roles.model";

@Injectable()
export class UsersService {

    constructor(@InjectModel(User) private userRepository: typeof User,
                private roleService: RolesService) {}

    async createUser(dto: CreateUserDto) {
        const user = await this.userRepository.create(dto);
        const role = await this.roleService.getRoleByValue("ADMIN")
        await user.$set('roles', [role.role_id])
        user.roles = [role]
        return user;

    }

    async getAllUsers() {
        const users = await this.userRepository.findAll({include: {all: true}, raw: true, nest: true});
        return users;

    }

    async getUserByEmail(email: string) {
        const user = await this.userRepository.findOne({
            where: { email },
            include: [Role]
        });
        return user ? user.get({ plain: true }) : null;
    }

    async addRole(dto: AddRoleDto) {
        const user = await this.userRepository.findByPk(dto.userId);
        const role = await this.roleService.getRoleByValue(dto.value);
        if (role && user) {
            await user.$add('role', role.role_id);
            return dto;
        }
        throw new HttpException('Пользователь или роль не найдены', HttpStatus.NOT_FOUND);

    }

    async ban(dto: BanUserDto) {
        const user = await this.userRepository.findByPk(dto.userId);
        if (!user) {
            throw new HttpException('Пользователь не найден', HttpStatus.NOT_FOUND);
        }
        const [affectedCount] = await this.userRepository.update(
            {
                banned: true,
                banReason: dto.banReason
            },
            {
                where: { user_id: dto.userId }
            }
        );
        if (affectedCount === 0) {
            throw new HttpException('Не удалось обновить пользователя', HttpStatus.INTERNAL_SERVER_ERROR);
        }
        const updatedUser = await this.userRepository.findByPk(dto.userId);
        return updatedUser;
    }
}
